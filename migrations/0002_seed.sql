-- ELEVANTE Cloudflare D1 Migration 0002: Operational RBAC, Categories, Core Services, Form Fields & CMS Defaults

-- 1. Core Sequences
INSERT OR IGNORE INTO sequences (name, value)
VALUES
  ('project_code', 1000),
  ('quote_number', 1000);

-- 2. System Roles
INSERT OR IGNORE INTO roles (id, slug, name, description, is_system)
VALUES
  ('00000000-0000-4000-8000-000000000001', 'customer', 'Customer', 'Registered client who submits project briefs, tracks progress, and approves quotations.', 1),
  ('00000000-0000-4000-8000-000000000002', 'staff', 'Agency Staff', 'Team member working on assigned projects and client deliverables.', 1),
  ('00000000-0000-4000-8000-000000000003', 'admin', 'Admin', 'Operations manager for services, enquiries, projects, quotations, and CMS.', 1),
  ('00000000-0000-4000-8000-000000000004', 'super_admin', 'Super Admin', 'Founder-level administrator with full RBAC governance and platform controls.', 1);

-- 3. Granular Permissions
INSERT OR IGNORE INTO permissions (id, code, module, description)
VALUES
  ('00000000-0000-4000-8100-000000000001', 'services.manage', 'services', 'Create, edit, publish, and archive service categories and services'),
  ('00000000-0000-4000-8100-000000000002', 'forms.manage', 'services', 'Configure dynamic service brief fields'),
  ('00000000-0000-4000-8100-000000000003', 'projects.read_all', 'projects', 'View all customer project requests'),
  ('00000000-0000-4000-8100-000000000004', 'projects.manage', 'projects', 'Update project status, assign staff, and manage workflows'),
  ('00000000-0000-4000-8100-000000000005', 'quotations.manage', 'quotations', 'Create, edit, and dispatch customer quotations'),
  ('00000000-0000-4000-8100-000000000006', 'enquiries.manage', 'enquiries', 'Review, update, and convert public contact enquiries'),
  ('00000000-0000-4000-8100-000000000007', 'portfolio.manage', 'cms', 'Publish and manage portfolio case studies'),
  ('00000000-0000-4000-8100-000000000008', 'cms.manage', 'cms', 'Edit website sections, testimonials, FAQs, and SEO metadata'),
  ('00000000-0000-4000-8100-000000000009', 'media.manage', 'media', 'Upload and organize public media library assets'),
  ('00000000-0000-4000-8100-000000000010', 'team.manage', 'team', 'Manage team roster and RBAC roles'),
  ('00000000-0000-4000-8100-000000000011', 'analytics.read', 'analytics', 'View agency KPIs and operational reports'),
  ('00000000-0000-4000-8100-000000000012', 'audit.read', 'audit', 'Inspect immutable administrative audit logs'),
  ('00000000-0000-4000-8100-000000000013', 'settings.manage', 'settings', 'Modify platform-wide settings');

INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.slug IN ('admin', 'super_admin');

INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN ('analytics.read')
WHERE r.slug = 'staff';

-- 4. Agency Founders
INSERT OR IGNORE INTO team_members (id, full_name, role_title, is_founder, bio, display_order, is_public, is_active)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Pranav Lamkhade',
    'Founder',
    1,
    'Leads technical architecture, full-stack web platforms, database engineering, and AI/analytics solutions at ELEVANTE.',
    1,
    1,
    1
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Omkar Sable',
    'Co-Founder',
    1,
    'Co-leads agency operations, client discovery, visual presentation, and cross-disciplinary execution at ELEVANTE.',
    2,
    1,
    1
  );

-- 5. Service Categories
INSERT OR IGNORE INTO service_categories (id, name, slug, description, icon_name, display_order, is_published)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'Web & 3D Experiences', 'web-3d-experiences', 'Production websites, marketing platforms, and interactive Three.js web experiences.', 'globe', 1, 1),
  ('22222222-2222-4222-8222-222222222202', 'Application Engineering', 'application-engineering', 'Full-stack web applications, client portals, and internal operational systems.', 'smartphone', 2, 1),
  ('22222222-2222-4222-8222-222222222203', 'Data Analytics & Automation', 'data-analytics-automation', 'Operational analytics dashboards and repeatable Excel/CSV automation pipelines.', 'bar-chart', 3, 1),
  ('22222222-2222-4222-8222-222222222204', 'AI Solutions', 'ai-solutions', 'Practical LLM integrations, RAG workflows, and intelligent business automation.', 'sparkles', 4, 1),
  ('22222222-2222-4222-8222-222222222205', 'Brand & Executive Design', 'brand-executive-design', 'Logo systems, brand guidelines, pitch decks, and professional document design.', 'pen-tool', 5, 1);

-- 6. Core Published Agency Services (aligned with ELEVANTE public capabilities)
INSERT OR IGNORE INTO services (
  id, category_id, title, slug, short_description, full_description,
  deliverables, features, tech_stack, estimated_timeline, pricing_mode, starting_price_minor, currency, display_order, is_featured, is_published
)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '22222222-2222-4222-8222-222222222201',
    'Website Development',
    'website-development',
    'Fast, accessible, SEO-ready websites built with Next.js, TypeScript, and modern server-first architecture.',
    'Custom high-converting websites engineered with semantic HTML, responsive design systems, structured metadata, and production Cloudflare edge deployment.',
    '["Responsive multi-page Next.js site","Technical SEO & Schema.org setup","Contact / brief workflow integration","Production deployment & handoff guide"]',
    '["Server-first rendering & Core Web Vitals tuning","WCAG AA contrast and keyboard navigation","Clean modular component system"]',
    '["Next.js","TypeScript","Tailwind CSS","Cloudflare Workers"]',
    '2–4 weeks',
    'starting_from',
    2500000,
    'INR',
    1,
    1,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '22222222-2222-4222-8222-222222222201',
    '3D Web Experiences',
    '3d-web-experiences',
    'Purposeful Three.js and React Three Fiber scenes engineered with graceful mobile fallbacks and strong Core Web Vitals.',
    'Interactive 3D product showcases, architectural hero scenes, and spatial storytelling that enrich brand clarity without bogging down low-power devices.',
    '["Custom Three.js / R3F interactive scene","Adaptive quality & reduced-motion fallback","Performance telemetry check","Integrated Next.js experience"]',
    '["Frame-budget optimization & GPU resource cleanup","Graceful 2D/WebP fallback on mobile","Interactive lighting and camera choreography"]',
    '["Three.js","React Three Fiber","Next.js","Motion"]',
    '3–5 weeks',
    'quote_only',
    NULL,
    'INR',
    2,
    1,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '22222222-2222-4222-8222-222222222202',
    'Application Development',
    'application-development',
    'Production client portals, internal dashboards, and relational SaaS systems backed by SQL databases and role-based security.',
    'End-to-end web application architecture featuring typed API routes, relational schema migrations, granular RBAC permissions, and verified audit logs.',
    '["Relational SQL schema & migrations","Role-based auth & session protection","Customer/Admin portals & workflows","Automated unit & integration verification"]',
    '["Strict server-side validation with Zod","Audit logging & role isolation","Edge-ready persistence on Cloudflare D1"]',
    '["Next.js","TypeScript","Cloudflare D1","Zod"]',
    '4–8 weeks',
    'quote_only',
    NULL,
    'INR',
    3,
    1,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '22222222-2222-4222-8222-222222222203',
    'Data Analytics',
    'data-analytics',
    'Structured reporting pipelines, operational KPI dashboards, and decision-ready analysis tailored to business metrics.',
    'Transform fragmented operational exports and relational records into repeatable analytical views, cohort metrics, and clear stakeholder dashboards.',
    '["Cleaned metrics data model","Interactive executive KPI dashboard","Automated refresh scripts & documentation"]',
    '["Deterministic KPI definitions","Exportable executive views","Anomaly and trend tracking"]',
    '["Python","SQL","TypeScript","Recharts / Web UI"]',
    '2–4 weeks',
    'starting_from',
    2000000,
    'INR',
    4,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    '22222222-2222-4222-8222-222222222203',
    'Excel & CSV Automation',
    'excel-csv-automation',
    'Automated cleaning, validation, transformation, and repeatable reporting workflows that replace error-prone manual spreadsheets.',
    'Eliminate hours of manual VLOOKUPs and fragile copy-paste spreadsheets with reproducible Python/TypeScript validation and reporting tools.',
    '["Automated ingestion & schema checks","Clean standardized Excel/CSV outputs","One-click execution script or web uploader"]',
    '["Strict error reporting on malformed rows","Consistent formula & summary templates","Zero vendor lock-in"]',
    '["Python","Pandas / OpenPyXL","CSV Pipelines"]',
    '1–3 weeks',
    'starting_from',
    1200000,
    'INR',
    5,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333306',
    '22222222-2222-4222-8222-222222222204',
    'AI Solutions',
    'ai-solutions',
    'Practical AI integrations, knowledge retrieval systems, and workflow assistants designed with strict data boundaries.',
    'Production RAG knowledge assistants, structured document extraction, and internal automation copilots engineered with verifiable citations and guardrails.',
    '["Document ingestion & chunking pipeline","Source-grounded Q&A assistant UI","Prompt safety & boundary validation"]',
    '["Exact source citations","Rate limiting and token budget controls","Evaluation checks for retrieval accuracy"]',
    '["Python","TypeScript","LLM APIs","Semantic Search"]',
    '3–6 weeks',
    'quote_only',
    NULL,
    'INR',
    6,
    1,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333307',
    '22222222-2222-4222-8222-222222222205',
    'Logo Design',
    'logo-design',
    'Distinctive, scalable brand marks engineered for print, web, favicons, and crisp responsive vector usage.',
    'Original geometric and typographic brand marks delivered across dark/light lockups, monochrome variants, and pixel-accurate web favicon suites.',
    '["Primary, horizontal & icon-only marks","Master vector SVG, EPS & PNG kit","Favicon & social avatar pack"]',
    '["Optical balance at 16px to billboard scale","Dark and light background variants","Full source rights upon completion"]',
    '["SVG Vector Systems","Brand Typography","Color Tokens"]',
    '1–2 weeks',
    'fixed_estimate',
    1000000,
    'INR',
    7,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333308',
    '22222222-2222-4222-8222-222222222205',
    'Branding Systems',
    'branding',
    'Cohesive color palettes, typography hierarchies, and visual guidelines that establish immediate customer trust.',
    'Complete brand identity foundations covering design tokens, typographic rules, UI direction, and clear usage guardrails across web and decks.',
    '["Brand identity & visual guidelines PDF","Web-ready CSS/Tailwind color & type scale","Social & collateral starter templates"]',
    '["WCAG contrast-checked palette tokens","Print & digital typography pairings","Unified iconography & layout rules"]',
    '["Design Systems","Tailwind Tokens","Figma / Vector"]',
    '2–3 weeks',
    'starting_from',
    1800000,
    'INR',
    8,
    0,
    1
  ),
  (
    '33333333-3333-4333-8333-333333333309',
    '22222222-2222-4222-8222-222222222205',
    'Document & Presentation Design',
    'document-presentation-design',
    'Investor pitch decks, technical proposals, and structured business documents built for clarity and persuasion.',
    'High-stakes slide decks, capability profiles, and structured proposals combining sharp executive storytelling with clean visual hierarchy.',
    '["Editable slide / document master deck","Custom data charts & visual diagrams","Print & web-ready PDF exports"]',
    '["Investor-ready narrative pacing","Clean grid alignment & typography","Reusable slide master layouts"]',
    '["Information Design","Visual Storytelling","PDF & Slide Systems"]',
    '1–2 weeks',
    'starting_from',
    900000,
    'INR',
    9,
    0,
    1
  );

-- 7. Dynamic Form Fields per Service (gives /services/[slug] and /dashboard/projects/new interactive intake forms)
INSERT OR IGNORE INTO service_form_fields (id, service_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order, is_active)
VALUES
  ('44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', 'target_audience', 'Primary Audience & Goal', 'textarea', 'Who visits the site and what key action should they take?', 'Helps align copy hierarchy and conversion structure.', '[]', 1, 0, 1),
  ('44444444-4444-4444-8444-444444444402', '33333333-3333-4333-8333-333333333301', 'existing_url', 'Current Website URL (if any)', 'url', 'https://example.com', 'Optional reference or existing site to replace.', '[]', 0, 1, 1),
  ('44444444-4444-4444-8444-444444444403', '33333333-3333-4333-8333-333333333302', 'scene_focus', '3D Experience Purpose', 'select', 'Select primary use case', 'Guides asset poly budget and camera interaction model.', '["Product Showcase","Interactive Hero Backdrop","Architectural / Spatial Tour","Brand Visualization"]', 1, 0, 1),
  ('44444444-4444-4444-8444-444444444404', '33333333-3333-4333-8333-333333333303', 'user_roles', 'Expected User Roles', 'text', 'e.g. Admin, Operations Staff, External Clients', 'Outlines authentication and authorization boundaries.', '[]', 1, 0, 1),
  ('44444444-4444-4444-8444-444444444405', '33333333-3333-4333-8333-333333333304', 'data_sources', 'Current Data Sources', 'textarea', 'e.g. PostgreSQL, Google Sheets, Stripe CSVs, ERP exports', 'Used to estimate ETL cleaning & dashboard queries.', '[]', 1, 0, 1),
  ('44444444-4444-4444-8444-444444444406', '33333333-3333-4333-8333-333333333305', 'spreadsheet_volume', 'Weekly File Volume & Format', 'text', 'e.g. 20 Excel workbooks (~50k rows) weekly', NULL, '[]', 1, 0, 1),
  ('44444444-4444-4444-8444-444444444407', '33333333-3333-4333-8333-333333333306', 'ai_workflow', 'Primary AI Workflow', 'select', 'Select core capability', NULL, '["Knowledge Base / RAG Q&A","Document Parsing & Extraction","Internal Workflow Assistant","API Integration"]', 1, 0, 1);

-- 8. Platform Settings Defaults
INSERT OR IGNORE INTO platform_settings (key, value, description, is_public)
VALUES
  (
    'agency_profile',
    '{"name":"ELEVANTE","email":"pranavlamkhade21@gmail.com","location":"Pune, Maharashtra, India","responseSla":"Within 1–2 business days"}',
    'Public agency contact and identity details',
    1
  ),
  (
    'default_currency',
    '{"code":"INR","symbol":"₹"}',
    'Default quotation currency',
    1
  ),
  (
    'upload_limits',
    '{"referenceMaxBytes":26214400,"deliverableMaxBytes":104857600,"publicMediaMaxBytes":52428800}',
    'File upload size caps in bytes',
    0
  );

-- 9. Initial Website Content Sections & FAQs
INSERT OR IGNORE INTO site_sections (id, page_key, section_key, title, subtitle, content, is_published)
VALUES
  (
    '55555555-5555-4555-8555-555555555501',
    'home',
    'hero',
    'Digital solutions built for measurable business elevation.',
    'ELEVANTE partners with founders and growing organizations to ship production websites, 3D web experiences, full-stack applications, data automation, AI workflows, and strategic brand design.',
    '{"primaryCtaLabel":"Start a Project","primaryCtaHref":"/contact","secondaryCtaLabel":"Explore Capabilities","secondaryCtaHref":"/services"}',
    1
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    'home',
    'intro',
    'One integrated agency for product engineering, data intelligence, and brand clarity.',
    'Full-stack software engineering, automation pipelines, AI integration, and visual brand systems aligned under one transparent workflow.',
    '{}',
    1
  );

INSERT OR IGNORE INTO faqs (id, category, service_id, question, answer, display_order, is_published)
VALUES
  (
    '66666666-6666-4666-8666-666666666601',
    'Workflow & Quotations',
    NULL,
    'How does starting a project with ELEVANTE work?',
    'You begin by exploring a service or sending an enquiry, sharing your goals and any reference files. We review your requirements, clarify open questions, and issue a structured quotation with deliverables, timeline, and terms before execution starts.',
    1,
    1
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    'Workflow & Quotations',
    NULL,
    'Do I pay online before receiving a scope review?',
    'No. ELEVANTE operates a quotation-first model: every project receives custom scoping and a transparent written quotation first so there are zero surprise costs.',
    2,
    1
  ),
  (
    '66666666-6666-4666-8666-666666666603',
    'Services & Delivery',
    NULL,
    'What digital solutions does ELEVANTE provide?',
    'We engineer websites, 3D web experiences, full-stack web applications, data analytics dashboards, Excel/CSV automation scripts, AI integrations, logo design, branding systems, and investor/business presentations.',
    3,
    1
  ),
  (
    '66666666-6666-4666-8666-666666666604',
    'Security & Ownership',
    NULL,
    'How do clients track progress and receive final deliverables?',
    'Registered clients access a private portal with real-time project status updates, direct clarification messaging threads, signed quotation records, and authenticated file downloads.',
    4,
    1
  );

