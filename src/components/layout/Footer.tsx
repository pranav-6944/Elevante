"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Mail, MapPin, ShieldCheck } from "lucide-react";
import { BRAND } from "@/config/site";
import { AGENCY_CONTACT } from "@/lib/content/public-defaults";
import { BrandLogo } from "@/components/common/BrandLogo";

const FOOTER_NAVIGATION = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Portfolio", href: "/portfolio" },
  { label: "FAQ", href: "/faq" },
  { label: "Contact", href: "/contact" },
];

const FOOTER_CAPABILITIES = [
  "Website & 3D Web Development",
  "Full-Stack Applications",
  "Data Analytics & CSV Automation",
  "AI Solutions & Workflows",
  "Branding, Logo & Deck Design",
];

export function Footer() {
  const pathname = usePathname();

  return (
    <footer className="relative z-0 overflow-hidden border-t border-white/10 bg-gradient-to-b from-[#07131e] via-[#061820] to-[#051018] pt-22 text-slate-300 sm:pt-24">
      {/* Ambient emerald glow blooms and subtle blueprint grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-12 -left-24 size-80 rounded-full bg-[radial-gradient(circle,rgba(49,156,120,0.2),transparent_68%)] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 -right-24 size-96 rounded-full bg-[radial-gradient(circle,rgba(36,91,112,0.22),transparent_68%)] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(52,211,153,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(52,211,153,0.035)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_90%_80%_at_50%_40%,transparent_40%,#000_100%)] bg-[size:48px_48px]"
      />

      <div className="relative mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Col 1: Brand Identity */}
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-flex items-center rounded-xl bg-white/95 px-3 py-1.5 shadow-xs ring-1 ring-white/25 transition-opacity hover:opacity-95"
            >
              <BrandLogo variant="horizontal" className="h-7 w-auto" />
            </Link>
            <p className="text-sm leading-relaxed text-slate-300/80">{BRAND.description}</p>
            <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
              <strong className="text-white">Quotation-First Studio</strong> · Full-Stack Web, AI
              &amp; Verified UPI Settlements (<span className="text-emerald-300">No COD</span>)
            </div>
          </div>

          {/* Col 2: Explore */}
          <div className="space-y-3.5">
            <h2 className="text-xs font-bold tracking-[0.14em] text-emerald-300 uppercase">
              Explore
            </h2>
            <ul className="space-y-2.5 text-sm">
              {FOOTER_NAVIGATION.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-2 text-slate-300/85 transition-colors hover:text-white"
                    >
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]"
                        />
                      ) : null}
                      <span className={active ? "font-medium text-white" : undefined}>
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Col 3: Capabilities */}
          <div className="space-y-3.5">
            <h2 className="text-xs font-bold tracking-[0.14em] text-emerald-300 uppercase">
              Capabilities
            </h2>
            <ul className="space-y-2.5 text-sm text-slate-300/80">
              {FOOTER_CAPABILITIES.map((cap) => (
                <li key={cap}>
                  <Link href="/services" className="transition-colors hover:text-white">
                    {cap}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Get in Touch */}
          <div className="space-y-4">
            <h2 className="text-xs font-bold tracking-[0.14em] text-emerald-300 uppercase">
              Get in Touch
            </h2>
            <div className="space-y-2.5 text-sm text-slate-300/85">
              <a
                href={`mailto:${AGENCY_CONTACT.email}`}
                className="flex items-center gap-2 transition-colors hover:text-white"
              >
                <Mail className="size-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>{AGENCY_CONTACT.email}</span>
              </a>
              <p className="flex items-center gap-2">
                <MapPin className="size-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <span>{AGENCY_CONTACT.location}</span>
              </p>
            </div>

            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#22c58b] to-[#1e9c83] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_22px_rgba(34,197,139,0.28)] transition-opacity hover:opacity-95"
            >
              <span>Request a Quotation</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>

            <div className="flex items-center gap-2.5 pt-1">
              <Link
                href="/login"
                aria-label="ELEVANTE Client Portal"
                title="Client Portal Login"
                className="inline-flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-slate-300 transition-colors hover:border-emerald-400/50 hover:text-white"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
              </Link>
              <a
                href={`mailto:${AGENCY_CONTACT.email}`}
                aria-label="Email ELEVANTE"
                title={AGENCY_CONTACT.email}
                className="inline-flex size-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-slate-300 transition-colors hover:border-emerald-400/50 hover:text-white"
              >
                <Mail className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Legal */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 py-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p>&copy; 2026 {BRAND.legalName}. All rights reserved.</p>
            <p className="text-[11px] text-slate-400/80">
              India IT Act &amp; DPDP Compliant &bull; Grievance &amp; Abuse Desk:{" "}
              <a href={`mailto:${AGENCY_CONTACT.email}`} className="underline hover:text-white">
                {AGENCY_CONTACT.email}
              </a>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy-policy" className="transition-colors hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-white">
              Terms &amp; Conditions
            </Link>
            <Link href="/terms#acceptable-use" className="transition-colors hover:text-white">
              Acceptable Use &amp; Legal
            </Link>
          </div>
        </div>
      </div>

      {/* Giant decorative bottom wordmark fading cleanly into floor */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto max-w-6xl overflow-hidden px-4 select-none sm:px-6"
      >
        <p className="font-heading -mb-2 bg-gradient-to-b from-emerald-400/20 via-teal-400/10 to-transparent bg-clip-text text-center text-[15vw] leading-[0.76] font-extrabold tracking-[0.16em] text-transparent sm:-mb-3 sm:text-[7.5rem] lg:text-[10.5rem]">
          ELEVANTE
        </p>
      </div>
    </footer>
  );
}
