-- ELEVANTE Migration 0007: Unified Team onboarding fields, Project/Quotation revision tracking, Service packages, and Client-sourced Testimonials

ALTER TABLE team_members ADD COLUMN department TEXT;
ALTER TABLE team_members ADD COLUMN email TEXT;
ALTER TABLE team_members ADD COLUMN phone TEXT;
ALTER TABLE team_members ADD COLUMN skills TEXT NOT NULL DEFAULT '[]';

ALTER TABLE testimonials ADD COLUMN source_project_id TEXT REFERENCES project_requests(id) ON DELETE SET NULL;
ALTER TABLE testimonials ADD COLUMN customer_id TEXT REFERENCES profiles(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_testimonials_source_project ON testimonials(source_project_id);

ALTER TABLE quotations ADD COLUMN revision_limit INTEGER NOT NULL DEFAULT 2;

ALTER TABLE project_requests ADD COLUMN revisions_included INTEGER NOT NULL DEFAULT 2;
ALTER TABLE project_requests ADD COLUMN revisions_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE project_requests ADD COLUMN service_tier TEXT;

ALTER TABLE services ADD COLUMN packages_json TEXT NOT NULL DEFAULT '[]';

