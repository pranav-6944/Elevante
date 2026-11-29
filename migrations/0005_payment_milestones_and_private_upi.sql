-- ELEVANTE Migration 0005: Keep UPI details private inside Client Portal (50/50 milestones) and add payment receipt sequence & index

INSERT OR IGNORE INTO sequences (name, value)
VALUES ('receipt_number', 1000);

CREATE INDEX IF NOT EXISTS idx_payment_records_project_created
  ON payment_records(project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_records_status_created
  ON payment_records(status, created_at DESC);

UPDATE platform_settings
SET
  value = '{"method":"UPI","schedule":"50_50_milestone","payeeName":"ELEVANTE","cashOnDelivery":false,"portalOnly":true}',
  description = 'Private Client Portal UPI milestone policy (50% advance, 50% upon completion; COD disabled)',
  is_public = 0
WHERE key = 'payment_policy';

UPDATE faqs
SET
  answer = 'Cash on Delivery (COD) is not accepted. ELEVANTE follows a quotation-first 50% / 50% model: after accepting your written quotation, pay 50% to start and the remaining 50% once completed deliverables are submitted—using the private verified UPI QR inside your Client Portal.'
WHERE id = '66666666-6666-4666-8666-666666666602';

