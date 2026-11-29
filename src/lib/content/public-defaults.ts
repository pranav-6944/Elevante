export interface CapabilityItem {
  id: string;
  title: string;
  category: string;
  description: string;
  iconKey:
    | "globe"
    | "box"
    | "smartphone"
    | "bar-chart"
    | "table"
    | "sparkles"
    | "pen-tool"
    | "layers"
    | "file-text";
}

export interface ProcessStep {
  step: string;
  title: string;
  description: string;
}

export interface AdvantageItem {
  title: string;
  description: string;
}

export interface AgencyStandardItem {
  pillar: string;
  title: string;
  description: string;
  highlights: string[];
}

export interface FaqEntry {
  id: string;
  category: "Workflow & Quotations" | "Services & Delivery" | "Security & Ownership";
  question: string;
  answer: string;
}

export const AGENCY_CONTACT = {
  email: "elevante529@gmail.com",
  location: "Pune, Maharashtra, India",
  responseSla: "Within 1–2 business days",
} as const;

export const CAPABILITIES: CapabilityItem[] = [
  {
    id: "website-development",
    title: "Website Development",
    category: "Web Engineering",
    description:
      "Fast, accessible, SEO-ready websites built with Next.js, TypeScript, and modern server-first architecture.",
    iconKey: "globe",
  },
  {
    id: "3d-web-experiences",
    title: "3D Web Experiences",
    category: "Interactive Web",
    description:
      "Purposeful Three.js and React Three Fiber scenes engineered with graceful mobile fallbacks and strong Core Web Vitals.",
    iconKey: "box",
  },
  {
    id: "application-development",
    title: "Application Development",
    category: "Full-Stack Platforms",
    description:
      "Production client portals, internal dashboards, and relational SaaS systems backed by PostgreSQL and role-based security.",
    iconKey: "smartphone",
  },
  {
    id: "data-analytics",
    title: "Data Analytics",
    category: "Data & Insights",
    description:
      "Structured reporting pipelines, operational KPI dashboards, and decision-ready analysis tailored to business metrics.",
    iconKey: "bar-chart",
  },
  {
    id: "excel-csv-automation",
    title: "Excel & CSV Automation",
    category: "Operations Automation",
    description:
      "Automated cleaning, validation, transformation, and repeatable reporting workflows that replace error-prone manual spreadsheets.",
    iconKey: "table",
  },
  {
    id: "ai-solutions",
    title: "AI Solutions",
    category: "Applied AI",
    description:
      "Practical AI integrations, knowledge retrieval systems, and workflow assistants designed with strict data boundaries.",
    iconKey: "sparkles",
  },
  {
    id: "logo-design",
    title: "Logo Design",
    category: "Brand Identity",
    description:
      "Distinctive, scalable brand marks engineered for print, web, favicons, and crisp responsive vector usage.",
    iconKey: "pen-tool",
  },
  {
    id: "branding",
    title: "Branding Systems",
    category: "Brand Identity",
    description:
      "Cohesive color palettes, typography hierarchies, and visual guidelines that establish immediate customer trust.",
    iconKey: "layers",
  },
  {
    id: "document-presentation-design",
    title: "Document & Presentation Design",
    category: "Executive Collateral",
    description:
      "Investor pitch decks, technical proposals, and structured business documents built for clarity and persuasion.",
    iconKey: "file-text",
  },
];

export const TECHNOLOGY_STACK = [
  "Next.js (App Router)",
  "React & TypeScript",
  "Tailwind CSS & shadcn/ui",
  "Three.js & Motion",
  "Cloudflare Workers & D1",
  "Zod Validation",
  "Python & Data Pipelines",
  "Resend Email Delivery",
] as const;

export const WORKFLOW_STAGES: ProcessStep[] = [
  {
    step: "01",
    title: "Explore & Submit Brief",
    description:
      "Select a service, complete tailored requirement fields, and attach reference documents or brand assets securely.",
  },
  {
    step: "02",
    title: "Review & Clarification",
    description:
      "Our team evaluates scope, timelines, and technical constraints, requesting targeted clarifications where needed.",
  },
  {
    step: "03",
    title: "Transparent Quotation",
    description:
      "Receive an itemized quotation outlining deliverables, milestones, timeline, and terms before any work begins.",
  },
  {
    step: "04",
    title: "Build, Track & Deliver",
    description:
      "Track every status change, collaborate in one project thread, and download final verified deliverables upon completion.",
  },
];

export const WHY_CHOOSE_ELEVANTE: AdvantageItem[] = [
  {
    title: "Production Architecture Over Templates",
    description:
      "Every web platform and client system is built with server-side validation, clean relational data models, and maintainable TypeScript.",
  },
  {
    title: "Engineering + Design Under One Roof",
    description:
      "From brand identity and executive decks to full-stack web apps and AI workflows, strategy and execution stay tightly aligned.",
  },
  {
    title: "Clear Quotation-First Engagement",
    description:
      "You review exact scope, deliverables, and timelines through structured quotations—no guesswork or hidden surprises.",
  },
  {
    title: "Search, Speed & Accessibility Built In",
    description:
      "Semantic HTML, Schema.org metadata, responsive mobile layouts, and Core Web Vitals optimization are treated as baseline standards.",
  },
];

export const AGENCY_STANDARDS: AgencyStandardItem[] = [
  {
    pillar: "Architecture & Craft",
    title: "Unified Cross-Disciplinary Studio",
    description:
      "Full-stack web systems, 3D interfaces, data automation, AI engineering, and brand identity operate inside one coordinated build pipeline rather than fragmented handoffs.",
    highlights: ["Full-Stack Web", "AI & Data Pipelines", "Brand Systems"],
  },
  {
    pillar: "Security & Isolation",
    title: "Production-Grade Data Boundaries",
    description:
      "Every client portal enforces Zod schema validation, signed HTTP-only session verification, role-based access control, and private tenant-isolated file downloads.",
    highlights: ["RBAC Permissions", "Private Object Storage", "Audit Logs"],
  },
  {
    pillar: "Verified Settlement",
    title: "Quotation-First 50% / 50% UPI Billing",
    description:
      "Every project starts with a written itemized quotation. Approved milestones (50% advance, 50% on delivery) are settled digitally via verified UPI inside your Client Portal—Cash on Delivery is not accepted.",
    highlights: ["50/50 Milestones", "Private Portal UPI", "No COD"],
  },
  {
    pillar: "Client Ownership",
    title: "Maintainable Source & Final Handoff",
    description:
      "Clean TypeScript architecture, versioned deliverables, technical documentation, and full intellectual property transfer once agreed engagement terms are settled.",
    highlights: ["Typed Codebases", "Versioned Releases", "Full IP Handoff"],
  },
];

export const PUBLIC_FAQS: FaqEntry[] = [
  {
    id: "how-projects-start",
    category: "Workflow & Quotations",
    question: "How does starting a project with ELEVANTE work?",
    answer:
      "You begin by exploring a service or sending an enquiry, sharing your goals and any reference files. We review your requirements, clarify open questions, and issue a structured quotation with deliverables, timeline, and terms before execution starts.",
  },
  {
    id: "upfront-payments",
    category: "Workflow & Quotations",
    question: "How do project payments work, and is Cash on Delivery accepted?",
    answer:
      "Cash on Delivery (COD) is not accepted. ELEVANTE follows a quotation-first 50% / 50% model: after accepting your written quotation, pay 50% to start and the remaining 50% once completed deliverables are submitted—using the private verified UPI QR inside your Client Portal.",
  },
  {
    id: "services-offered",
    category: "Services & Delivery",
    question: "What digital solutions does ELEVANTE provide?",
    answer:
      "ELEVANTE provides website development, 3D web experiences, full-stack web application development, data analytics, Excel/CSV automation, AI solutions, logo design, branding systems, and document and presentation design.",
  },
  {
    id: "project-tracking",
    category: "Services & Delivery",
    question: "How do clients track progress and receive final deliverables?",
    answer:
      "Once the Client Portal is active, each project maintains a recorded status history, direct client-agency messaging, reference uploads, and permissioned deliverable downloads in a single workspace.",
  },
  {
    id: "file-security",
    category: "Security & Ownership",
    question: "How are uploaded reference files and deliverables kept private?",
    answer:
      "Client reference attachments and project deliverables are stored in private, access-controlled storage buckets and accessed through short-lived, authorized signed links scoped strictly to your account and assigned team members.",
  },
  {
    id: "seo-mobile-standards",
    category: "Security & Ownership",
    question: "Are ELEVANTE websites optimized for mobile performance and search visibility?",
    answer:
      "Yes. We build mobile-responsive layouts using server-rendered HTML, clean URL structures, Schema.org structured data, accessible semantics, and minimal client-side JavaScript for strong Core Web Vitals.",
  },
];

export const PRIVACY_SECTIONS = [
  {
    title: "1. Information We Collect",
    body: "When you submit a contact enquiry, register for the Client Portal, or request a project quotation, ELEVANTE collects information you directly provide, including your name, email address, phone number, company name, project requirements, and uploaded reference files.",
  },
  {
    title: "2. How We Use Your Information",
    body: "We use your information strictly to evaluate project enquiries, prepare quotations, communicate regarding active engagements, deliver project files, maintain security and audit trails, and send essential transactional notifications.",
  },
  {
    title: "3. Data Isolation & File Protection",
    body: "Client accounts, project briefs, messages, and deliverables are protected through server-side role-based authorization checks and signed session verification. Private project files are stored separately from public website media and served only after authenticated project ownership checks.",
  },
  {
    title: "4. Third-Party Infrastructure",
    body: "ELEVANTE operates on managed edge cloud infrastructure including Cloudflare Workers (application hosting), Cloudflare D1 & R2 (database and file storage), and Resend (transactional email delivery). We do not sell customer data to third parties.",
  },
  {
    title: "5. Retention & Contact",
    body: "Project records and deliverables are retained to support ongoing client access, revision history, and legal compliance. To request updates or deletion of your account information, contact us at elevante529@gmail.com.",
  },
];

export const TERMS_SECTIONS = [
  {
    title: "1. Scope, Quotation & Verified UPI Settlement",
    body: "Submitting an enquiry or project brief through ELEVANTE initiates a scope review and does not constitute a binding service contract until ELEVANTE issues a written quotation and both parties confirm scope, timeline, and fees. All project settlements follow a 50% advance / 50% completion schedule processed digitally via verified UPI inside the ELEVANTE Client Portal; Cash on Delivery (COD) is not accepted.",
  },
  {
    title: "2. Client Responsibilities & Reference Materials",
    body: "Clients agree to provide accurate project requirements, timely feedback during clarification and review stages, and only upload reference files, brand assets, or data they have lawful authority to share.",
  },
  {
    title: "3. Deliverables & Revisions",
    body: "Deliverables, milestone schedules, and included revision rounds are defined per project in the approved quotation. Requests beyond the agreed scope may require an updated quotation revision prior to execution.",
  },
  {
    title: "4. Intellectual Property",
    body: "Upon completion and settlement of agreed engagement terms, ownership or licensing of custom project deliverables transfers to the client as specified in the project quotation, excluding reusable open-source libraries and pre-existing agency tooling.",
  },
  {
    title: "5. Platform Acceptable Use",
    body: "Users must not attempt unauthorized access to other customer accounts, probe private endpoints, upload malicious files, or disrupt platform availability. Accounts violating security boundaries may be suspended immediately.",
  },
];
