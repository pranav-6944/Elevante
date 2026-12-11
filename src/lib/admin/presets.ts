import type { FormFieldType, PricingMode } from "@/types/database";

export const TEAM_ROLE_TITLE_OPTIONS = [
  "Founder & Lead Architect",
  "Co-Founder & Engineering Lead",
  "Principal Full-Stack Engineer",
  "AI & Data Systems Engineer",
  "3D & Creative Frontend Engineer",
  "Brand & UI/UX Designer",
  "Solutions Consultant",
  "QA & Security Engineer",
  "Project Coordinator",
] as const;

export const TEAM_DEPARTMENT_OPTIONS = [
  "Engineering & Web",
  "AI & Data Science",
  "3D & Brand Design",
  "Product & Operations",
  "Quality & Security",
] as const;

export const TEAM_SKILL_PRESETS = [
  "Next.js",
  "TypeScript",
  "Cloudflare Workers",
  "Python",
  "AI / RAG",
  "Data Analytics",
  "Three.js",
  "Brand Systems",
  "UI/UX Design",
  "Security & Auth",
] as const;

export const GOOD_TESTIMONIAL_RATINGS = [
  { value: "5.0", label: "5.0 ★ — Exceptional" },
  { value: "4.5", label: "4.5 ★ — Outstanding" },
  { value: "4.0", label: "4.0 ★ — Very Good" },
  { value: "3.5", label: "3.5 ★ — Solid Delivery" },
  { value: "3.0", label: "3.0 ★ — Satisfactory" },
] as const;

export const CLIENT_ALL_RATINGS = [
  ...GOOD_TESTIMONIAL_RATINGS,
  { value: "2.5", label: "2.5 ★ — Needs Improvement" },
  { value: "2.0", label: "2.0 ★ — Below Expectations" },
  { value: "1.5", label: "1.5 ★ — Poor" },
  { value: "1.0", label: "1.0 ★ — Very Poor" },
] as const;

export const INDUSTRY_OPTIONS = [
  "SaaS & Technology",
  "E-Commerce & Retail",
  "FinTech & Payments",
  "AI & Knowledge Platforms",
  "Manufacturing & B2B",
  "Healthcare & Wellness",
  "Education & EdTech",
  "Consulting & Professional Services",
  "Media & Creative",
] as const;

export interface CaseStudyTemplate {
  id: string;
  label: string;
  industry: string;
  challenge: string;
  solution: string;
  outcomes: string[];
  techStack: string[];
}

export const CASE_STUDY_TEMPLATES: readonly CaseStudyTemplate[] = [
  {
    id: "web-launch",
    label: "High-Converting Website & SEO Launch",
    industry: "SaaS & Technology",
    challenge:
      "The client's legacy website suffered from slow mobile page loads, unclear service positioning, and fragmented lead capture without structured brief qualification.",
    solution:
      "Re-engineered the site on Next.js App Router and edge caching with structured Schema.org JSON-LD, mobile-first responsive flows, Turnstile spam protection, and integrated brief intake.",
    outcomes: [
      "Cut mobile above-the-fold render delay while preserving full interactivity",
      "Unified lead intake into automated email alerts & Client Portal project tracking",
      "Clean technical SEO architecture with dynamic sitemap & canonical metadata",
    ],
    techStack: ["Next.js", "TypeScript", "Tailwind CSS", "Cloudflare Workers", "Turnstile"],
  },
  {
    id: "fullstack-portal",
    label: "Custom Full-Stack Portal & Workflow App",
    industry: "Consulting & Professional Services",
    challenge:
      "Manual spreadsheets and email threads caused missed handoffs, version confusion on files, and unverified payment confirmations across client engagements.",
    solution:
      "Built a role-based customer & admin workspace with encrypted authentication, file storage, milestone quotations, verified UPI tracking, and automated audit logs.",
    outcomes: [
      "Centralized all client briefs, approvals, files, and receipts in one workspace",
      "Enforced strict RBAC isolation and per-tenant access controls",
      "Eliminated manual status updates with real-time timeline and email alerts",
    ],
    techStack: ["Next.js", "TypeScript", "Cloudflare D1", "PBKDF2 Auth", "Resend"],
  },
  {
    id: "ai-assistant",
    label: "AI Knowledge & RAG Workflow System",
    industry: "AI & Knowledge Platforms",
    challenge:
      "Internal teams spent hours searching unstructured PDFs and SOP documents with inconsistent answers and zero source traceability.",
    solution:
      "Engineered a retrieval-augmented generation (RAG) knowledge assistant with structured document chunking, source citation links, and strict prompt safety guardrails.",
    outcomes: [
      "Instant cited answers grounded strictly in verified company documents",
      "Automated document parsing pipelines cutting repetitive review overhead",
      "Configurable rate limits and access boundaries per workspace role",
    ],
    techStack: ["Python", "Next.js", "Semantic Search", "RAG Pipeline", "TypeScript"],
  },
  {
    id: "data-automation",
    label: "Data Analytics & Excel/CSV Automation",
    industry: "E-Commerce & Retail",
    challenge:
      "Operations teams reconciled multiple raw CSV/Excel exports manually each week, leading to reporting delays and formula errors.",
    solution:
      "Designed an automated ETL validation pipeline transforming raw exports into executive dashboards, KPI breakdowns, and styled multi-sheet Excel workbooks.",
    outcomes: [
      "Zero manual spreadsheet cleanup before weekly leadership reviews",
      "Automated schema validation flagging anomalies before aggregation",
      "Interactive executive filters with instant formatted workbook exports",
    ],
    techStack: ["Python", "SQL", "ETL Pipelines", "TypeScript", "Chart Visualizations"],
  },
  {
    id: "brand-system",
    label: "Brand Identity & Visual Guidelines",
    industry: "Media & Creative",
    challenge:
      "Inconsistent visual assets, mismatched colors across web and decks, and outdated brand collateral weakened customer trust.",
    solution:
      "Crafted a cohesive geometric mark, optical typography hierarchy, WCAG-verified color tokens, and reusable web/deck collateral kits.",
    outcomes: [
      "Unified brand recognition across desktop, mobile web, and pitch decks",
      "Ready-to-ship SVG vector mark suite and CSS/Tailwind theme tokens",
      "Faster asset production for product launches and partner outreach",
    ],
    techStack: ["Design Systems", "SVG Vector", "Tailwind Tokens", "Brand Guidelines"],
  },
];

export interface TestimonialTemplate {
  id: string;
  label: string;
  recommendedRating: "5.0" | "4.5" | "4.0" | "3.5" | "3.0";
  defaultRole: string;
  quoteTemplate: string;
}

export const TESTIMONIAL_TEMPLATES: readonly TestimonialTemplate[] = [
  {
    id: "transparent-delivery",
    label: "Transparent Scope & Fast Execution (5.0 ★)",
    recommendedRating: "5.0",
    defaultRole: "Founder & CEO",
    quoteTemplate:
      "ELEVANTE delivered our {service} with total clarity from written quotation to final handoff. Every milestone, revision, and file lived cleanly inside the Client Portal with zero guesswork.",
  },
  {
    id: "engineering-quality",
    label: "Clean Engineering & Mobile Polish (4.5 ★)",
    recommendedRating: "4.5",
    defaultRole: "Head of Operations",
    quoteTemplate:
      "Working with ELEVANTE on {service} noticeably upgraded our speed and reliability. Communication stayed structured throughout, and our team adopted the final deliverable immediately.",
  },
  {
    id: "data-ai-clarity",
    label: "Automation & Time Saved (5.0 ★)",
    recommendedRating: "5.0",
    defaultRole: "Operations Lead",
    quoteTemplate:
      "What used to take our team hours every week is now clean and automated thanks to ELEVANTE's {service} build. Practical engineering with attentive post-launch handoff.",
  },
  {
    id: "brand-precision",
    label: "Brand Cohesion & Trust (4.5 ★)",
    recommendedRating: "4.5",
    defaultRole: "Product Director",
    quoteTemplate:
      "ELEVANTE translated our vision into a cohesive {service} system that worked seamlessly across web and client presentations. Structured revisions and crisp attention to detail.",
  },
  {
    id: "reliable-milestone",
    label: "Reliable & Structured Delivery (4.0 ★)",
    recommendedRating: "4.0",
    defaultRole: "Managing Partner",
    quoteTemplate:
      "Clear documentation, responsive feedback loops, and straightforward milestone settlements made our {service} project easy to manage from day one.",
  },
];

export const TIMELINE_PRESETS = [
  "1 week",
  "1–2 weeks",
  "2–3 weeks",
  "2–4 weeks",
  "3–6 weeks",
  "4–8 weeks",
  "6–10 weeks",
  "Ongoing milestone schedule",
] as const;

export const SERVICE_TECH_STACK_PRESETS = [
  "Next.js",
  "TypeScript",
  "React",
  "Tailwind CSS",
  "Three.js",
  "Cloudflare Workers",
  "Cloudflare D1",
  "Python",
  "PostgreSQL",
  "LLM / RAG",
  "SQL Analytics",
  "Figma / Vector",
] as const;

export const SERVICE_DELIVERABLE_PRESETS = [
  "Responsive Production Frontend",
  "Admin & Client Role-Based Controls",
  "Database Schema & Validation APIs",
  "SEO Metadata & Schema.org Graph",
  "Interactive Dashboard & Exports",
  "Automated ETL / Script Pipeline",
  "Brand Guidelines & Vector SVG Kit",
  "Full Deployment & Source Code Handoff",
] as const;

export const SERVICE_FEATURE_PRESETS = [
  "Mobile-first accessibility & WCAG contrast",
  "Turnstile / server-side validation guards",
  "Clean modular architecture with tests",
  "Real-time portal progress & revision logs",
  "Performance-tuned assets & caching",
] as const;

export interface ServiceBlueprint {
  id: string;
  label: string;
  estimatedTimeline: string;
  pricingMode: PricingMode;
  shortDescription: string;
  deliverables: string[];
  features: string[];
  techStack: string[];
}

export const SERVICE_BLUEPRINTS: readonly ServiceBlueprint[] = [
  {
    id: "web-engineering",
    label: "Production Website Blueprint",
    estimatedTimeline: "2–4 weeks",
    pricingMode: "starting_from",
    shortDescription:
      "Fast, mobile-first website engineered for SEO clarity, conversion flows, and long-term maintainability.",
    deliverables: [
      "Responsive Production Frontend",
      "SEO Metadata & Schema.org Graph",
      "Full Deployment & Source Code Handoff",
    ],
    features: [
      "Mobile-first accessibility & WCAG contrast",
      "Performance-tuned assets & caching",
      "Turnstile / server-side validation guards",
    ],
    techStack: ["Next.js", "TypeScript", "Tailwind CSS", "Cloudflare Workers"],
  },
  {
    id: "app-engineering",
    label: "Full-Stack Portal / App Blueprint",
    estimatedTimeline: "4–8 weeks",
    pricingMode: "quote_only",
    shortDescription:
      "End-to-end web application with RBAC permissions, relational D1/SQL storage, and secure workflow APIs.",
    deliverables: [
      "Responsive Production Frontend",
      "Admin & Client Role-Based Controls",
      "Database Schema & Validation APIs",
      "Full Deployment & Source Code Handoff",
    ],
    features: [
      "Turnstile / server-side validation guards",
      "Clean modular architecture with tests",
      "Real-time portal progress & revision logs",
    ],
    techStack: ["Next.js", "TypeScript", "Cloudflare Workers", "Cloudflare D1", "Tailwind CSS"],
  },
  {
    id: "ai-data-blueprint",
    label: "AI / Data Automation Blueprint",
    estimatedTimeline: "3–6 weeks",
    pricingMode: "starting_from",
    shortDescription:
      "Structured analytics pipelines, Excel/CSV automation, or source-grounded AI assistants tailored to operations.",
    deliverables: [
      "Interactive Dashboard & Exports",
      "Automated ETL / Script Pipeline",
      "Full Deployment & Source Code Handoff",
    ],
    features: [
      "Clean modular architecture with tests",
      "Turnstile / server-side validation guards",
      "Performance-tuned assets & caching",
    ],
    techStack: ["Python", "TypeScript", "SQL Analytics", "LLM / RAG"],
  },
  {
    id: "brand-design-blueprint",
    label: "Brand & Design Collateral Blueprint",
    estimatedTimeline: "1–2 weeks",
    pricingMode: "starting_from",
    shortDescription:
      "Cohesive visual marks, design token guidelines, and presentation systems engineered for instant credibility.",
    deliverables: ["Brand Guidelines & Vector SVG Kit", "Full Deployment & Source Code Handoff"],
    features: ["Mobile-first accessibility & WCAG contrast", "Performance-tuned assets & caching"],
    techStack: ["Figma / Vector", "Tailwind CSS"],
  },
];

export interface FormFieldPreset {
  id: string;
  presetName: string;
  label: string;
  fieldKey: string;
  fieldType: FormFieldType;
  placeholder: string;
  helpText: string;
  options: Array<{ label: string; value: string }>;
  isRequired: boolean;
}

export const FORM_FIELD_PRESETS: readonly FormFieldPreset[] = [
  {
    id: "target_audience",
    presetName: "Primary Audience & Goal (Textarea)",
    label: "Primary Audience & Goal",
    fieldKey: "target_audience",
    fieldType: "textarea",
    placeholder: "Who visits or uses this solution and what action should they take?",
    helpText: "Helps align information hierarchy and core workflow design.",
    options: [],
    isRequired: true,
  },
  {
    id: "existing_url",
    presetName: "Current Website / App URL (URL)",
    label: "Current Website or Reference URL",
    fieldKey: "existing_url",
    fieldType: "url",
    placeholder: "https://example.com",
    helpText: "Optional current site or benchmark product for comparison.",
    options: [],
    isRequired: false,
  },
  {
    id: "design_direction",
    presetName: "Preferred Visual Direction (Select)",
    label: "Preferred Visual Direction",
    fieldKey: "design_direction",
    fieldType: "select",
    placeholder: "Choose visual direction",
    helpText: "Guides layout density, typography, and motion character.",
    options: [
      { label: "Clean Minimalist", value: "minimalist" },
      { label: "Bold Editorial / Modern", value: "bold_modern" },
      { label: "Enterprise Corporate", value: "enterprise" },
      { label: "Interactive / 3D Showcase", value: "interactive_3d" },
    ],
    isRequired: false,
  },
  {
    id: "required_integrations",
    presetName: "Integrations Needed (Multi-select)",
    label: "Required Integrations",
    fieldKey: "required_integrations",
    fieldType: "multiselect",
    placeholder: "Select needed integrations",
    helpText: "Select all third-party services or data connectors required.",
    options: [
      { label: "Email Notifications (Resend/SMTP)", value: "email" },
      { label: "Payment / Billing Ledger", value: "payments" },
      { label: "CRM / Lead Sync", value: "crm" },
      { label: "AI / LLM Search", value: "ai_search" },
      { label: "Analytics & Exports", value: "analytics" },
    ],
    isRequired: false,
  },
  {
    id: "launch_window",
    presetName: "Target Launch Window (Select)",
    label: "Preferred Launch Window",
    fieldKey: "launch_window",
    fieldType: "select",
    placeholder: "Select timeframe",
    helpText: "Indicates urgency for milestone scheduling.",
    options: [
      { label: "Within 2 weeks", value: "2_weeks" },
      { label: "2–4 weeks", value: "2_4_weeks" },
      { label: "1–2 months", value: "1_2_months" },
      { label: "Flexible / Quality First", value: "flexible" },
    ],
    isRequired: true,
  },
  {
    id: "content_ready",
    presetName: "Are Copy & Brand Assets Ready? (Radio)",
    label: "Are copy & brand assets ready?",
    fieldKey: "content_ready",
    fieldType: "radio",
    placeholder: "",
    helpText: "Determines whether copywriting or asset creation is included.",
    options: [
      { label: "Yes, everything is ready", value: "ready" },
      { label: "Partially ready (need refinement)", value: "partial" },
      { label: "No, need ELEVANTE assistance", value: "need_help" },
    ],
    isRequired: true,
  },
];

export const FORM_OPTION_SET_PRESETS = [
  { id: "yes_no", label: "Yes / No", value: "Yes|yes\nNo|no" },
  {
    id: "timeline",
    label: "1–2w / 2–4w / 1–2m / Flexible",
    value: "1–2 Weeks|1_2_weeks\n2–4 Weeks|2_4_weeks\n1–2 Months|1_2_months\nFlexible|flexible",
  },
  {
    id: "scale",
    label: "MVP / Growth / Enterprise",
    value: "Lean MVP|mvp\nGrowth Scale|growth\nEnterprise Custom|enterprise",
  },
] as const;

export const REVISION_LIMIT_OPTIONS = [1, 2, 3, 5, 10] as const;

export interface QuotationScopeTemplate {
  id: string;
  label: string;
  title: string;
  scopeSummary: string;
  estimatedDuration: string;
  revisionLimit: number;
  items: Array<{ title: string; description: string; quantity: number; unitPriceMajor: string }>;
}

export const QUOTATION_SCOPE_TEMPLATES: readonly QuotationScopeTemplate[] = [
  {
    id: "website-standard",
    label: "Website Development Scope (2 Rounds)",
    title: "Production Website Engineering & SEO Launch",
    scopeSummary:
      "Complete responsive website architecture, brand UI alignment, structured SEO & OpenGraph setup, spam-protected lead intake, and production deployment handover.",
    estimatedDuration: "2–4 weeks",
    revisionLimit: 2,
    items: [
      {
        title: "UX Architecture & Responsive UI Build",
        description: "Mobile-first pages, animations, and accessible components",
        quantity: 1,
        unitPriceMajor: "18000",
      },
      {
        title: "Backend Intake, SEO & Edge Deployment",
        description: "Turnstile protection, email routing, sitemap, and production deploy",
        quantity: 1,
        unitPriceMajor: "7000",
      },
    ],
  },
  {
    id: "fullstack-portal",
    label: "Full-Stack Portal Scope (3 Rounds)",
    title: "Custom Full-Stack Web Portal & Role Workflows",
    scopeSummary:
      "Authenticated multi-role workspace covering database schema design, API validation, portal dashboards, secure file workflows, and production rollout.",
    estimatedDuration: "4–6 weeks",
    revisionLimit: 3,
    items: [
      {
        title: "Database Schema, Auth & RBAC APIs",
        description: "Parameterized SQL layer, session security, and permissions",
        quantity: 1,
        unitPriceMajor: "25000",
      },
      {
        title: "Client & Admin Workspace Modules",
        description: "Interactive UI modules, exports, and notification workflows",
        quantity: 1,
        unitPriceMajor: "30000",
      },
    ],
  },
  {
    id: "brand-kit",
    label: "Brand & Identity Scope (3 Rounds)",
    title: "Brand Identity System & Visual Guidelines",
    scopeSummary:
      "Logo suite across light/dark lockups, typography hierarchy, WCAG color tokens, favicon kit, and practical digital usage documentation.",
    estimatedDuration: "1–2 weeks",
    revisionLimit: 3,
    items: [
      {
        title: "Vector Logo Marks & Favicon Pack",
        description: "Primary, horizontal, icon-only SVGs + web icons",
        quantity: 1,
        unitPriceMajor: "10000",
      },
      {
        title: "Brand Color, Type & Collateral Guidelines",
        description: "PDF guide and CSS/Tailwind token sheet",
        quantity: 1,
        unitPriceMajor: "8000",
      },
    ],
  },
];

export interface ServicePackageTier {
  tier: "starter" | "growth" | "enterprise";
  name: string;
  summary: string;
  deliveryLabel: string;
  revisions: number;
  priceMinor: number | null;
  highlights: string[];
}

export function resolveServicePackages({
  packagesJson,
  title,
  pricingMode,
  startingPriceMinor,
  estimatedTimeline,
  deliverables,
}: {
  packagesJson?: unknown;
  title: string;
  pricingMode: PricingMode;
  startingPriceMinor: number | null;
  estimatedTimeline: string | null;
  deliverables: string[];
}): ServicePackageTier[] {
  if (Array.isArray(packagesJson) && packagesJson.length > 0) {
    const valid = packagesJson.filter(
      (p): p is ServicePackageTier =>
        Boolean(p) &&
        typeof p === "object" &&
        typeof (p as ServicePackageTier).name === "string" &&
        typeof (p as ServicePackageTier).summary === "string"
    );
    if (valid.length > 0) return valid;
  }

  const baseMinor = startingPriceMinor && startingPriceMinor > 0 ? startingPriceMinor : null;
  const topDeliverables = deliverables.slice(0, 3);
  const timeline = estimatedTimeline || "2–4 weeks";

  return [
    {
      tier: "starter",
      name: "Starter Scope",
      summary: `Focused core delivery for ${title} with essential launch deliverables.`,
      deliveryLabel: timeline,
      revisions: 2,
      priceMinor: pricingMode === "quote_only" || !baseMinor ? null : baseMinor,
      highlights:
        topDeliverables.length > 0
          ? topDeliverables.slice(0, 2)
          : ["Core requirement implementation", "Written scope & clean handoff"],
    },
    {
      tier: "growth",
      name: "Growth Standard",
      summary: `End-to-end production ${title} with integrations, analytics, and polish.`,
      deliveryLabel: timeline,
      revisions: 3,
      priceMinor: pricingMode === "quote_only" || !baseMinor ? null : Math.round(baseMinor * 1.75),
      highlights:
        topDeliverables.length > 0
          ? topDeliverables
          : [
              "Full responsive workflows",
              "SEO, validation & QA verification",
              "Source code ownership",
            ],
    },
    {
      tier: "enterprise",
      name: "Custom Scale",
      summary: `Tailored multi-milestone architecture built around complex integrations.`,
      deliveryLabel: "Milestone schedule",
      revisions: 5,
      priceMinor: null,
      highlights: [
        "Custom SLA & milestone roadmap",
        "Dedicated technical architecture review",
        "Extended QA & deployment support",
      ],
    },
  ];
}
