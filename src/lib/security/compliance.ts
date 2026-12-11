export const LEGAL_POLICY_VERSION = "2026-12-v1" as const;

export const LEGAL_POLICY_META = {
  version: LEGAL_POLICY_VERSION,
  effectiveDate: "December 11, 2026",
  entityName: "ELEVANTE Digital Solutions",
  jurisdiction: "Pune, Maharashtra, India",
  grievanceOfficerTitle: "Grievance & Compliance Desk",
  grievanceEmail: "elevante529@gmail.com",
  grievanceAckWindow: "within 24 hours",
  grievanceResolutionWindow: "within 15 days",
} as const;

export interface LegalAcceptanceCheck {
  termsAcceptedAt?: string | null;
  termsVersion?: string | null;
}

export function needsLegalPolicyAcceptance(state: LegalAcceptanceCheck): boolean {
  return !state.termsAcceptedAt || state.termsVersion !== LEGAL_POLICY_VERSION;
}

const DISGUISED_EXECUTABLE_TOKENS = new Set([
  "exe",
  "bat",
  "cmd",
  "sh",
  "ps1",
  "vbs",
  "vbe",
  "js",
  "jse",
  "wsf",
  "wsh",
  "msi",
  "msp",
  "dll",
  "scr",
  "pif",
  "com",
  "hta",
  "cpl",
  "jar",
  "php",
  "phtml",
  "asp",
  "aspx",
  "jsp",
  "pyw",
]);

export function hasDisguisedExecutableExtension(filename: string): boolean {
  const leaf = filename.split(/[/\\]/).pop() ?? "";
  const parts = leaf.toLowerCase().split(".").filter(Boolean);
  if (parts.length <= 1) return false;
  // Inspect every extension token after the base stem to catch `.exe.pdf` or `.php.jpg`.
  for (let i = 1; i < parts.length; i++) {
    if (DISGUISED_EXECUTABLE_TOKENS.has(parts[i]!)) {
      return true;
    }
  }
  return false;
}

// High-confidence unlawful/cybercrime intent patterns (phrased narrowly to avoid false positives on benign dev briefs)
const PROHIBITED_ABUSE_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  {
    label: "phishing or credential harvesting",
    pattern:
      /\b(phishing\s+(?:kit|page|site|template|campaign)|credential\s+harvester|clone\s+(?:bank|upi|paypal|gmail|login)\s+page|fake\s+kyc\s+(?:site|portal)|steal\s+(?:otp|passwords|credentials|cvv))\b/i,
  },
  {
    label: "malware, ransomware, or cyberattack tooling",
    pattern:
      /\b(build\s+(?:a\s+)?(?:ransomware|keylogger|trojan|rat|stealer|spyware|botnet)|ddos\s+(?:tool|panel|stresser|service)|sqlmap\s+exploit|exploit\s+payload|undetectable\s+crypter)\b/i,
  },
  {
    label: "financial carding, counterfeit documents, or fraud",
    pattern:
      /\b(carding\s+(?:site|shop|dumps)|cvv\s+(?:dumps|shop)|fake\s+(?:aadhaar|pan\s+card|passport|marksheet|degree|invoice|bank\s+statement)\s+generator|counterfeit\s+(?:currency|ids))\b/i,
  },
  {
    label: "illegal gambling, narcotics, or CSAM",
    pattern:
      /\b(unlicensed\s+(?:satta|betting|casino)\s+panel|sell\s+(?:illegal\s+drugs|narcotics|weapons)|child\s+sexual\s+(?:abuse|exploitation)|csam)\b/i,
  },
  {
    label: "non-consensual deepfake or extortion",
    pattern:
      /\b(deepfake\s+(?:extortion|blackmail|nude|revenge)|sextortion|bypass\s+government\s+kyc)\b/i,
  },
];

export function assessProhibitedContentRisk(
  inputs: ReadonlyArray<string | null | undefined>
): { ok: true } | { ok: false; category: string; message: string } {
  const combined = inputs
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join("\n")
    .replace(/\s+/g, " ");

  if (!combined) return { ok: true };

  for (const rule of PROHIBITED_ABUSE_PATTERNS) {
    if (rule.pattern.test(combined)) {
      return {
        ok: false,
        category: rule.label,
        message:
          "This submission was blocked by ELEVANTE's Acceptable Use & Legal Compliance Policy. ELEVANTE strictly prohibits requests involving illegal acts, cyberattacks, fraud, phishing, counterfeit materials, or unlawful content under Indian and international laws.",
      };
    }
  }

  return { ok: true };
}

