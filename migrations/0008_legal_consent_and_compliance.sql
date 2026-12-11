-- ELEVANTE Migration 0008: Legal Consent Tracking (India DPDP Act 2023, IT Rules 2021, GDPR/International Compliance)

ALTER TABLE profiles ADD COLUMN terms_accepted_at TEXT;
ALTER TABLE profiles ADD COLUMN terms_version TEXT;

