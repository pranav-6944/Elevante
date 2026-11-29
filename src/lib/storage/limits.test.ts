import assert from "node:assert/strict";
import test from "node:test";
import { D1_MAX_FILE_BYTES, D1_MAX_TOTAL_UPLOAD_BYTES, resolveUploadLimits } from "./limits.ts";

test("resolveUploadLimits enforces consistent 10 MB / 25 MB caps in D1 fallback mode and scales for R2", () => {
  const d1 = resolveUploadLimits(false);
  assert.equal(d1.mode, "d1_fallback");
  assert.equal(d1.attachmentMaxBytes, D1_MAX_FILE_BYTES);
  assert.equal(d1.publicMediaMaxBytes, D1_MAX_FILE_BYTES);
  assert.equal(d1.deliverableMaxBytes, D1_MAX_FILE_BYTES);
  assert.equal(d1.attachmentTotalMaxBytes, D1_MAX_TOTAL_UPLOAD_BYTES);
  assert.equal(d1.attachmentMaxLabel, "10 MB");
  assert.equal(d1.attachmentTotalMaxLabel, "25 MB");

  const r2 = resolveUploadLimits(true);
  assert.equal(r2.mode, "r2");
  assert.equal(r2.attachmentMaxLabel, "25 MB");
  assert.equal(r2.publicMediaMaxLabel, "50 MB");
  assert.equal(r2.deliverableMaxLabel, "90 MB");
});

