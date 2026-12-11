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
    id: "collection",
    title: "1. Data Fiduciary Notice & Information We Collect",
    body: "ELEVANTE Digital Solutions ('ELEVANTE', operating from Pune, Maharashtra, India) collects information you directly provide when submitting enquiries, creating an account, setting up credentials, or managing project requests — including your full name, email address, phone number, company/organization, technical project specifications, payment UTR references, and uploaded project files. We process data strictly for declared, legitimate service purposes in accordance with India's Digital Personal Data Protection Act, 2023 (DPDP Act), India's Information Technology Act, 2000, the EU/UK GDPR, and CCPA/CPRA.",
  },
  {
    id: "consent-purpose",
    title: "2. Explicit Consent, Audit Proof & How We Use Data",
    body: "You explicitly consent to our Privacy Policy, Terms & Conditions, and Acceptable Use Policy upon registration or first-time portal sign-in. ELEVANTE records a verifiable consent timestamp (terms_accepted_at), policy version, and security metadata strictly to maintain contractual audit trails, prepare quotations, fulfill deliverables, verify milestone UPI payments, enforce anti-spam Turnstile checks, and deliver essential transactional alerts.",
  },
  {
    id: "isolation-cookies",
    title: "3. Tenant Isolation, Security Controls & Essential Cookies",
    body: "Passwords are hashed with PBKDF2-SHA256, and Client Portal sessions rely strictly on signed HTTP-only cookies (elevante_session) plus server-side role-based access control (RBAC). Uploaded project files are stored outside public web paths and served exclusively after authenticated project ownership verification. ELEVANTE does not deploy invasive third-party advertising trackers or sell personal information.",
  },
  {
    id: "infrastructure",
    title: "4. Cloud Processors & International Transfers",
    body: "ELEVANTE relies on reputable edge cloud infrastructure providers including Cloudflare (application runtime, Workers, Turnstile bot protection, D1/R2 encrypted storage) and Resend (verified domain transactional email delivery). Where international routing occurs across global edge nodes, contractual and technical encryption safeguards apply.",
  },
  {
    id: "retention-law",
    title: "5. Retention, Statutory Compliance & Law Enforcement",
    body: "Account, quotation, invoice/receipt, and security audit logs are retained for active service delivery, dispute resolution, and mandatory statutory record-keeping under Indian tax, corporate, and cyber-security directives (including CERT-In / IT Act compliance). We may preserve or disclose account records when strictly compelled by valid Indian or competent international court orders, subpoenas, or cybercrime investigations.",
  },
  {
    id: "rights-grievance",
    title: "6. Data Principal Rights & Grievance Officer (India IT Rules 2021 / DPDP / GDPR)",
    body: "Under India's DPDP Act 2023, EU/UK GDPR, and CCPA/CPRA, you have the right to request a summary of your personal data, seek correction/updates, nominate a representative (DPDP), or request account deactivation and deletion (subject to mandatory legal/tax retention obligations). Direct all privacy, deletion, or grievance inquiries to our Grievance & Compliance Desk at elevante529@gmail.com (Pune, Maharashtra, India). Per IT (Intermediary Guidelines) Rules 2021, grievances are acknowledged within 24 hours and resolved within 15 days.",
  },
];

export const TERMS_SECTIONS = [
  {
    id: "scope-settlement",
    title: "1. Quotation-First Contract Scope & Verified Digital UPI Settlement (No COD)",
    body: "Submitting an enquiry or project brief on ELEVANTE initiates a technical feasibility review and does not create a binding service contract until ELEVANTE issues a formal written quotation and you confirm acceptance inside the Client Portal. Accepted engagements follow a 50% advance milestone before work begins and 50% balance milestone upon delivery preview, payable digitally via verified UPI inside your private portal. Cash on Delivery (COD) is strictly not accepted.",
  },
  {
    id: "client-warranties",
    title: "2. Client Authority & Lawfulness Warranties",
    body: "By registering, signing in, or submitting any brief, text, domain, dataset, design file, or API credential, you represent and warrant that (a) you are at least 18 years old or legally authorized to contract, (b) all materials shared are accurate and lawfully licensed or owned by you without infringing copyright, trademark, trade secret, or privacy rights of any third party, and (c) your intended project and downstream operation comply with all applicable Indian and international laws.",
  },
  {
    id: "acceptable-use",
    title: "3. Acceptable Use & Strict Prohibition of Illegal Activities",
    body: "In strict compliance with India's Information Technology Act, 2000, IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 (Rule 3(1)(b)), the Bharatiya Nyaya Sanhita (BNS), Copyright Act 1957, US DMCA / CFAA, and international anti-cybercrime & sanctions frameworks (including UN / OFAC restrictions), users MUST NOT use ELEVANTE to request, upload, host, automate, or facilitate: phishing pages, credential harvesters, malware, ransomware, keyloggers, DDoS/spam tools, unauthorized scraping or account bypasses, fraudulent investment or fake KYC/government portals, counterfeit IDs/invoices/goods, non-consensual deepfakes, CSAM, money laundering, unlicensed gambling/narcotics, impersonation, hate speech, or any unlawful activity.",
  },
  {
    id: "no-liability-indemnity",
    title: "4. Zero Liability Shield for User Misuse & Client Indemnification",
    body: "ELEVANTE operates strictly as an independent technical engineering and design provider executing specifications supplied by clients. ELEVANTE IS NOT RESPONSIBLE OR LIABLE FOR ANY ILLEGAL ACTIVITY, REGULATORY VIOLATION, FRAUD, INTELLECTUAL PROPERTY INFRINGEMENT, DATA BREACH ON CLIENT-HOSTED INFRASTRUCTURE, OR UNLAWFUL BUSINESS CONDUCT PERFORMED BY ANY CLIENT, ACCOUNT HOLDER, OR THIRD PARTY THROUGH OR AFTER USING DELIVERABLES. You agree to fully defend, indemnify, and hold harmless ELEVANTE Digital Solutions, its founders, staff, and service partners from any claims, regulatory penalties, damages, government notices, and reasonable legal fees arising from your submissions, instructions, or downstream use of any delivered website, application, script, AI workflow, or brand asset.",
  },
  {
    id: "enforcement-cooperation",
    title: "5. Immediate Rejection, Account Termination & Law Enforcement Cooperation",
    body: "ELEVANTE deploys automated and manual abuse screening and reserves the unconditional right to refuse any brief, suspend or permanently terminate offending accounts, delete malicious files without refund, and issue DMCA/IP takedowns upon actual knowledge or lawful notice. Where unlawful conduct, cybercrime, or statutory violation is suspected or reported, ELEVANTE preserves relevant audit trails (consent timestamps, IP hashes, briefs, and logs) and cooperates fully with CERT-In, Indian Cyber Crime Police, Indian courts, and competent international regulatory authorities.",
  },
  {
    id: "deliverables-compliance",
    title: "6. Intellectual Property, Revisions & Downstream Regulatory Responsibility",
    body: "Deliverables, milestone schedules, and included revision rounds are governed by each accepted quotation. Full IP rights in custom project deliverables transfer to the client upon verified completion of all milestone payments, excluding third-party open-source packages and pre-existing agency templates/tooling. Clients remain solely responsible for compliance, business licensing, GST/tax filings, domain legalities, cookie/privacy disclosures, and payment compliance on their deployed production properties.",
  },
  {
    id: "governing-law-grievance",
    title: "7. Grievance Redressal, Abuse Reporting & Governing Jurisdiction (India)",
    body: "These Terms and any dispute arising from ELEVANTE's platform or services are governed by the laws of India, with exclusive jurisdiction vested in competent courts in Pune, Maharashtra, India (subject only to mandatory non-waivable consumer law rights in your jurisdiction). To report illegal usage, copyright infringement (DMCA / Indian Copyright Act), or submit a formal grievance, contact the ELEVANTE Grievance & Compliance Desk at elevante529@gmail.com (acknowledged within 24 hours; resolved within 15 days per IT Rules, 2021).",
  },
];
