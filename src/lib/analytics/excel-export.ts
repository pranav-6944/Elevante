import type { FilteredAnalyticsReport } from "./summary.ts";
import type { EnrichedAdminCustomer } from "./customers.ts";

interface CellSpec {
  value: string | number;
  type?: "string" | "number";
  style?: number; // 0=body, 1=header(navy/white), 2=title, 3=section, 4=currency, 5=int, 6=pct, 7=zebraBody, 8=zebraCurrency, 9=zebraInt
}

const textEncoder = new TextEncoder();

// Formula-injection safety prefix for untrusted user-supplied string cells in Excel
export function sanitizeSpreadsheetText(raw: unknown): string {
  const str = String(raw ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function xmlEscape(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function colLetter(indexZeroBased: number): string {
  let n = indexZeroBased;
  let res = "";
  while (n >= 0) {
    res = String.fromCharCode((n % 26) + 65) + res;
    n = Math.floor(n / 26) - 1;
  }
  return res;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createStoredZip(entries: Array<{ path: string; content: string }>): Uint8Array {
  const fileParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBytes = textEncoder.encode(entry.path);
    const dataBytes = textEncoder.encode(entry.content);
    const sum = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename encoding
    lv.setUint16(8, 0, true); // STORE (no compression)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, sum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    fileParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, sum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of fileParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);
  return output;
}

function buildWorksheetXml({
  rows,
  colWidths,
  freezeFirstRow = false,
  autoFilterRef,
  drawingRid,
}: {
  rows: CellSpec[][];
  colWidths: number[];
  freezeFirstRow?: boolean;
  autoFilterRef?: string;
  drawingRid?: string;
}): string {
  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");

  const sheetDataXml = rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 1;
      const cellsXml = row
        .map((cell, cIdx) => {
          const ref = `${colLetter(cIdx)}${rowNum}`;
          const styleAttr = cell.style ? ` s="${cell.style}"` : "";
          const isNum =
            (cell.type === "number" || typeof cell.value === "number") &&
            Number.isFinite(Number(cell.value));
          if (isNum) {
            return `<c r="${ref}"${styleAttr}><v>${Number(cell.value)}</v></c>`;
          }
          const safe = xmlEscape(sanitizeSpreadsheetText(cell.value));
          return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t>${safe}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowNum}">${cellsXml}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetViews>
    <sheetView workbookViewId="0">${freezeFirstRow ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ""}</sheetView>
  </sheetViews>
  <cols>${colsXml}</cols>
  <sheetData>${sheetDataXml}</sheetData>
  ${autoFilterRef ? `<autoFilter ref="${autoFilterRef}"/>` : ""}
  ${drawingRid ? `<drawing r:id="${drawingRid}"/>` : ""}
</worksheet>`;
}

function buildBarChartXml({
  title,
  categoriesRef,
  series,
  grouping = "clustered",
}: {
  title: string;
  categoriesRef: string;
  series: Array<{ name: string; valuesRef: string; colorHex: string }>;
  grouping?: "clustered" | "stacked";
}): string {
  const serXml = series
    .map(
      (s, idx) => `
      <c:ser>
        <c:idx val="${idx}"/>
        <c:order val="${idx}"/>
        <c:tx><c:v>${xmlEscape(s.name)}</c:v></c:tx>
        <c:spPr><a:solidFill><a:srgbClr val="${s.colorHex}"/></a:solidFill></c:spPr>
        <c:cat><c:strRef><c:f>${categoriesRef}</c:f></c:strRef></c:cat>
        <c:val><c:numRef><c:f>${s.valuesRef}</c:numRef></c:val>
      </c:ser>`
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:chart>
    <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1200" b="1"/><a:t>${xmlEscape(title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
    <c:plotArea>
      <c:layout/>
      <c:barChart>
        <c:barDir val="col"/>
        <c:grouping val="${grouping}"/>
        ${serXml}
        <c:axId val="1"/>
        <c:axId val="2"/>
      </c:barChart>
      <c:catAx>
        <c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:crossAx val="2"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="2"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines/><c:crossAx val="1"/>
      </c:valAx>
    </c:plotArea>
    <c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
</c:chartSpace>`;
}

function buildStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
    <numFmt numFmtId="165" formatCode="0.0&quot;%&quot;"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="15"/><color rgb="FF17264F"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF188662"/><name val="Calibri"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF17264F"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEDF5F2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5F6F2"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD5DDE5"/></left>
      <right style="thin"><color rgb="FFD5DDE5"/></right>
      <top style="thin"><color rgb="FFD5DDE5"/></top>
      <bottom style="thin"><color rgb="FFD5DDE5"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="10">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="4" borderId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="3" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="3" fontId="0" fillId="3" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;
}

export function buildAnalyticsExcelWorkbook(report: FilteredAnalyticsReport): Uint8Array {
  const sheetName1 = "Executive Summary & Charts";
  const escapedSheet1 = `'${sheetName1.replaceAll("'", "''")}'`;

  const monthRows =
    report.monthlySeries.length > 0
      ? report.monthlySeries
      : [
          {
            monthKey: "none",
            label: "Current",
            enquiries: 0,
            projects: 0,
            quotedMajor: 0,
            verifiedPaidMajor: 0,
          },
        ];

  const serviceRows =
    report.serviceBreakdown.length > 0
      ? report.serviceBreakdown
      : [
          {
            serviceId: "none",
            title: "No Projects Yet",
            categoryName: "All",
            count: 0,
            completedCount: 0,
            quotedMajor: 0,
            verifiedPaidMajor: 0,
          },
        ];

  // Sheet 1 Grid:
  // Row 1: Banner Title
  // Row 2: Generated timestamp + filter summary
  // Row 4: KPI & Funnel table headers (Col A..B) | Monthly Trend headers (Col D..G) | Service Demand headers (Col I..L)
  const summaryRows: CellSpec[][] = [
    [
      { value: "ELEVANTE — Executive Analytics & Pipeline Workbook", style: 2 },
      { value: "", style: 2 },
      { value: "" },
      { value: "", style: 2 },
      { value: "", style: 2 },
      { value: "", style: 2 },
      { value: "", style: 2 },
      { value: "" },
      { value: "", style: 2 },
      { value: "", style: 2 },
      { value: "", style: 2 },
      { value: "", style: 2 },
    ],
    [
      {
        value: `Generated: ${new Date().toISOString().slice(0, 10)} | Window: ${report.filters.datePreset.toUpperCase()} | Currency: ${report.filters.currency}`,
        style: 3,
      },
      { value: "", style: 3 },
    ],
    [],
    [
      { value: "Funnel & KPI Metric", style: 1 },
      { value: "Value", style: 1 },
      { value: "" },
      { value: "Month", style: 1 },
      { value: "Enquiries", style: 1 },
      { value: "Projects", style: 1 },
      { value: "Verified Paid", style: 1 },
      { value: "" },
      { value: "Service Title", style: 1 },
      { value: "Requests", style: 1 },
      { value: "Completed", style: 1 },
      { value: "Quoted Total", style: 1 },
    ],
  ];

  const kpiPairs: Array<[string, number, number]> = [
    ...report.funnelSteps.map((f): [string, number, number] => [f.stage, f.count, 5]),
    ["Active Clients", report.funnel.activeCustomers, 5],
    ["Repeat Clients (2+ Projects)", report.funnel.repeatCustomers, 5],
    ["Lead Conversion (%)", report.funnel.conversionRatePct, 6],
    ["Project Completion (%)", report.funnel.completionRatePct, 6],
    ["Verified Payments Count", report.funnel.verifiedPaymentsCount, 5],
    ["Pending UTR Verifications", report.funnel.pendingPaymentsCount, 5],
  ];

  const maxDataRows = Math.max(kpiPairs.length, monthRows.length, serviceRows.length);
  for (let i = 0; i < maxDataRows; i++) {
    const zebra = i % 2 === 1;
    const row: CellSpec[] = [];

    const kpi = kpiPairs[i];
    if (kpi) {
      row.push({ value: kpi[0], style: zebra ? 7 : 0 });
      row.push({ value: kpi[1], type: "number", style: kpi[2] });
    } else {
      row.push({ value: "" }, { value: "" });
    }
    row.push({ value: "" });

    const m = monthRows[i];
    if (m) {
      row.push({ value: m.label, style: zebra ? 7 : 0 });
      row.push({ value: m.enquiries, type: "number", style: zebra ? 9 : 5 });
      row.push({ value: m.projects, type: "number", style: zebra ? 9 : 5 });
      row.push({ value: m.verifiedPaidMajor, type: "number", style: zebra ? 8 : 4 });
    } else {
      row.push({ value: "" }, { value: "" }, { value: "" }, { value: "" });
    }
    row.push({ value: "" });

    const s = serviceRows[i];
    if (s) {
      row.push({ value: s.title, style: zebra ? 7 : 0 });
      row.push({ value: s.count, type: "number", style: zebra ? 9 : 5 });
      row.push({ value: s.completedCount, type: "number", style: zebra ? 9 : 5 });
      row.push({ value: s.quotedMajor, type: "number", style: zebra ? 8 : 4 });
    }

    summaryRows.push(row);
  }

  const funnelEndRow = 4 + Math.max(1, report.funnelSteps.length);
  const monthEndRow = 4 + monthRows.length;
  const serviceEndRow = 4 + serviceRows.length;

  const chart1Xml = buildBarChartXml({
    title: "Monthly Activity: Enquiries vs Projects",
    categoriesRef: `${escapedSheet1}!$D$5:$D$${monthEndRow}`,
    series: [
      {
        name: "Enquiries",
        valuesRef: `${escapedSheet1}!$E$5:$E$${monthEndRow}`,
        colorHex: "245B70",
      },
      {
        name: "Projects",
        valuesRef: `${escapedSheet1}!$F$5:$F$${monthEndRow}`,
        colorHex: "319C78",
      },
    ],
  });

  const chart2Xml = buildBarChartXml({
    title: "Service Demand & Completions",
    categoriesRef: `${escapedSheet1}!$I$5:$I$${serviceEndRow}`,
    series: [
      {
        name: "Requests",
        valuesRef: `${escapedSheet1}!$J$5:$J$${serviceEndRow}`,
        colorHex: "17264F",
      },
      {
        name: "Completed",
        valuesRef: `${escapedSheet1}!$K$5:$K$${serviceEndRow}`,
        colorHex: "319C78",
      },
    ],
  });

  const chart3Xml = buildBarChartXml({
    title: "Conversion Funnel Breakdown",
    categoriesRef: `${escapedSheet1}!$A$5:$A$${funnelEndRow}`,
    series: [
      { name: "Count", valuesRef: `${escapedSheet1}!$B$5:$B$${funnelEndRow}`, colorHex: "319C78" },
    ],
  });

  const chartAnchorStartRow = maxDataRows + 6;
  const drawing1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${chartAnchorStartRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${chartAnchorStartRow + 15}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Chart 1"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId1"/></a:graphicData></a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>6</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${chartAnchorStartRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>12</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${chartAnchorStartRow + 15}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr><xdr:cNvPr id="3" name="Chart 2"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId2"/></a:graphicData></a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${chartAnchorStartRow + 16}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>6</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${chartAnchorStartRow + 31}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr><xdr:cNvPr id="4" name="Chart 3"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId3"/></a:graphicData></a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
</xdr:wsDr>`;

  const sheet1Xml = buildWorksheetXml({
    rows: summaryRows,
    colWidths: [28, 12, 3, 14, 12, 12, 16, 3, 28, 12, 12, 16],
    drawingRid: "rId1",
  });

  // Sheet 2: Projects
  const projectRows: CellSpec[][] = [
    [
      { value: "Project Code", style: 1 },
      { value: "Title", style: 1 },
      { value: "Client Name", style: 1 },
      { value: "Client Email", style: 1 },
      { value: "Service", style: 1 },
      { value: "Status", style: 1 },
      { value: "Priority", style: 1 },
      { value: "Budget Hint", style: 1 },
      { value: "Revisions Used", style: 1 },
      { value: "Revisions Included", style: 1 },
      { value: "Submitted Date", style: 1 },
    ],
    ...report.filteredProjects.map((p, i): CellSpec[] => {
      const z = i % 2 === 1;
      return [
        { value: p.project_code, style: z ? 7 : 0 },
        { value: p.title, style: z ? 7 : 0 },
        { value: p.customerName, style: z ? 7 : 0 },
        { value: p.customerEmail, style: z ? 7 : 0 },
        { value: p.serviceTitle, style: z ? 7 : 0 },
        { value: p.status.replaceAll("_", " "), style: z ? 7 : 0 },
        { value: p.priority, style: z ? 7 : 0 },
        { value: p.budget_range ?? "Custom", style: z ? 7 : 0 },
        { value: p.revisions_used, type: "number", style: z ? 9 : 5 },
        { value: p.revisions_included, type: "number", style: z ? 9 : 5 },
        { value: p.submitted_at.slice(0, 10), style: z ? 7 : 0 },
      ];
    }),
  ];
  const sheet2Xml = buildWorksheetXml({
    rows: projectRows,
    colWidths: [14, 28, 22, 26, 24, 18, 12, 18, 15, 18, 15],
    freezeFirstRow: true,
    autoFilterRef: `A1:K${Math.max(1, projectRows.length)}`,
  });

  // Sheet 3: Payments & Quotations
  const paymentRows: CellSpec[][] = [
    [
      { value: "Type", style: 1 },
      { value: "Reference / Quote #", style: 1 },
      { value: "Project Code", style: 1 },
      { value: "Client Name", style: 1 },
      { value: "Status", style: 1 },
      { value: "Currency", style: 1 },
      { value: "Amount", style: 1 },
      { value: "Milestone / UTR", style: 1 },
      { value: "Receipt #", style: 1 },
      { value: "Date", style: 1 },
    ],
    ...report.filteredQuotes.map((q, i): CellSpec[] => {
      const z = i % 2 === 1;
      return [
        { value: "Quotation", style: z ? 7 : 0 },
        { value: q.quote_number, style: z ? 7 : 0 },
        { value: q.projectCode, style: z ? 7 : 0 },
        { value: q.customerName, style: z ? 7 : 0 },
        { value: q.status.replaceAll("_", " "), style: z ? 7 : 0 },
        { value: q.currency, style: z ? 7 : 0 },
        { value: q.total_minor / 100, type: "number", style: z ? 8 : 4 },
        { value: `${q.revision_limit} rev included`, style: z ? 7 : 0 },
        { value: "", style: z ? 7 : 0 },
        { value: q.created_at.slice(0, 10), style: z ? 7 : 0 },
      ];
    }),
    ...report.filteredPayments.map((pay, i): CellSpec[] => {
      const z = (report.filteredQuotes.length + i) % 2 === 1;
      return [
        { value: "UPI Payment", style: z ? 7 : 0 },
        { value: pay.id.slice(0, 8), style: z ? 7 : 0 },
        { value: pay.projectCode, style: z ? 7 : 0 },
        { value: pay.customerName, style: z ? 7 : 0 },
        { value: pay.status, style: z ? 7 : 0 },
        { value: pay.currency, style: z ? 7 : 0 },
        { value: pay.amount_minor / 100, type: "number", style: z ? 8 : 4 },
        {
          value: `${pay.milestone}${pay.utr_reference ? ` · UTR ${pay.utr_reference}` : ""}`,
          style: z ? 7 : 0,
        },
        { value: pay.receipt_number ?? "", style: z ? 7 : 0 },
        { value: pay.created_at.slice(0, 10), style: z ? 7 : 0 },
      ];
    }),
  ];
  const sheet3Xml = buildWorksheetXml({
    rows: paymentRows,
    colWidths: [14, 18, 14, 22, 16, 10, 15, 28, 15, 14],
    freezeFirstRow: true,
    autoFilterRef: `A1:J${Math.max(1, paymentRows.length)}`,
  });

  // Sheet 4: Enquiries
  const enquiryRows: CellSpec[][] = [
    [
      { value: "Contact Name", style: 1 },
      { value: "Email", style: 1 },
      { value: "Company", style: 1 },
      { value: "Phone", style: 1 },
      { value: "Service Interest", style: 1 },
      { value: "Subject", style: 1 },
      { value: "Status", style: 1 },
      { value: "Created Date", style: 1 },
    ],
    ...report.filteredEnquiries.map((e, i): CellSpec[] => {
      const z = i % 2 === 1;
      return [
        { value: e.name, style: z ? 7 : 0 },
        { value: e.email, style: z ? 7 : 0 },
        { value: e.company ?? "", style: z ? 7 : 0 },
        { value: e.phone ?? "", style: z ? 7 : 0 },
        { value: e.service_interest ?? "", style: z ? 7 : 0 },
        { value: e.subject, style: z ? 7 : 0 },
        { value: e.status, style: z ? 7 : 0 },
        { value: e.created_at.slice(0, 10), style: z ? 7 : 0 },
      ];
    }),
  ];
  const sheet4Xml = buildWorksheetXml({
    rows: enquiryRows,
    colWidths: [20, 26, 20, 16, 24, 30, 14, 14],
    freezeFirstRow: true,
    autoFilterRef: `A1:H${Math.max(1, enquiryRows.length)}`,
  });

  // Sheet 5: Customers
  const customerRows: CellSpec[][] = [
    [
      { value: "Customer Name", style: 1 },
      { value: "Email", style: 1 },
      { value: "Company", style: 1 },
      { value: "Account Status", style: 1 },
      { value: "Email Verified", style: 1 },
      { value: "Projects", style: 1 },
      { value: "Paid (INR)", style: 1 },
      { value: "Paid (USD)", style: 1 },
      { value: "Joined Date", style: 1 },
      { value: "Last Active", style: 1 },
    ],
    ...report.customers.map((c, i): CellSpec[] => {
      const z = i % 2 === 1;
      return [
        { value: c.full_name, style: z ? 7 : 0 },
        { value: c.email, style: z ? 7 : 0 },
        { value: c.company_name ?? "", style: z ? 7 : 0 },
        { value: c.is_active ? "Active" : "Deactivated", style: z ? 7 : 0 },
        { value: c.is_verified ? "Verified" : "Unverified", style: z ? 7 : 0 },
        { value: c.projectCount, type: "number", style: z ? 9 : 5 },
        { value: c.totalSpentMinorInr / 100, type: "number", style: z ? 8 : 4 },
        { value: c.totalSpentMinorUsd / 100, type: "number", style: z ? 8 : 4 },
        { value: c.created_at.slice(0, 10), style: z ? 7 : 0 },
        { value: c.last_seen_at ? c.last_seen_at.slice(0, 10) : "Never", style: z ? 7 : 0 },
      ];
    }),
  ];
  const sheet5Xml = buildWorksheetXml({
    rows: customerRows,
    colWidths: [22, 26, 20, 15, 14, 10, 15, 15, 14, 14],
    freezeFirstRow: true,
    autoFilterRef: `A1:J${Math.max(1, customerRows.length)}`,
  });

  return createStoredZip([
    {
      path: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet5.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
  <Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
  <Override PartName="/xl/charts/chart2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
  <Override PartName="/xl/charts/chart3.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
</Types>`,
    },
    {
      path: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      path: "xl/workbook.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${xmlEscape(sheetName1)}" sheetId="1" r:id="rId1"/>
    <sheet name="Projects Pipeline" sheetId="2" r:id="rId2"/>
    <sheet name="Payments &amp; Quotations" sheetId="3" r:id="rId3"/>
    <sheet name="Enquiries &amp; Leads" sheetId="4" r:id="rId4"/>
    <sheet name="Customer Directory" sheetId="5" r:id="rId5"/>
  </sheets>
</workbook>`,
    },
    {
      path: "xl/_rels/workbook.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet5.xml"/>
  <Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    { path: "xl/styles.xml", content: buildStylesXml() },
    { path: "xl/worksheets/sheet1.xml", content: sheet1Xml },
    {
      path: "xl/worksheets/_rels/sheet1.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`,
    },
    { path: "xl/worksheets/sheet2.xml", content: sheet2Xml },
    { path: "xl/worksheets/sheet3.xml", content: sheet3Xml },
    { path: "xl/worksheets/sheet4.xml", content: sheet4Xml },
    { path: "xl/worksheets/sheet5.xml", content: sheet5Xml },
    { path: "xl/drawings/drawing1.xml", content: drawing1Xml },
    {
      path: "xl/drawings/_rels/drawing1.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart3.xml"/>
</Relationships>`,
    },
    { path: "xl/charts/chart1.xml", content: chart1Xml },
    { path: "xl/charts/chart2.xml", content: chart2Xml },
    { path: "xl/charts/chart3.xml", content: chart3Xml },
  ]);
}

export function buildCustomersExcelWorkbook(customers: EnrichedAdminCustomer[]): Uint8Array {
  const sheetName = "Customers Summary";
  const rows: CellSpec[][] = [
    [
      { value: "Customer Name", style: 1 },
      { value: "Email", style: 1 },
      { value: "Company", style: 1 },
      { value: "Phone", style: 1 },
      { value: "Segment", style: 1 },
      { value: "Verified", style: 1 },
      { value: "Total Projects", style: 1 },
      { value: "Active Projects", style: 1 },
      { value: "Paid Revenue (INR)", style: 1 },
      { value: "Paid Revenue (USD)", style: 1 },
      { value: "Enquiries", style: 1 },
      { value: "Joined", style: 1 },
    ],
    ...customers.map((c, i): CellSpec[] => {
      const z = i % 2 === 1;
      return [
        { value: c.full_name, style: z ? 7 : 0 },
        { value: c.email, style: z ? 7 : 0 },
        { value: c.company_name ?? "", style: z ? 7 : 0 },
        { value: c.phone ?? "", style: z ? 7 : 0 },
        { value: c.segment.replaceAll("_", " "), style: z ? 7 : 0 },
        { value: c.is_verified ? "Verified" : "Unverified", style: z ? 7 : 0 },
        { value: c.projectCount, type: "number", style: z ? 9 : 5 },
        { value: c.activeProjectsCount, type: "number", style: z ? 9 : 5 },
        { value: c.totalPaidMinorInr / 100, type: "number", style: z ? 8 : 4 },
        { value: c.totalPaidMinorUsd / 100, type: "number", style: z ? 8 : 4 },
        { value: c.enquiryCount, type: "number", style: z ? 9 : 5 },
        { value: c.created_at.slice(0, 10), style: z ? 7 : 0 },
      ];
    }),
  ];

  const sheet1Xml = buildWorksheetXml({
    rows,
    colWidths: [22, 26, 20, 15, 16, 12, 14, 15, 18, 18, 12, 14],
    freezeFirstRow: true,
    autoFilterRef: `A1:L${Math.max(1, rows.length)}`,
  });

  return createStoredZip([
    {
      path: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
    },
    {
      path: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      path: "xl/workbook.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${xmlEscape(sheetName)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
    },
    {
      path: "xl/_rels/workbook.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    { path: "xl/styles.xml", content: buildStylesXml() },
    { path: "xl/worksheets/sheet1.xml", content: sheet1Xml },
  ]);
}
