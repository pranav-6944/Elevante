import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { JetBrains_Mono, Outfit, Work_Sans } from "next/font/google";
import { BRAND } from "@/config/site";
import { getPublicEnv } from "@/config/env";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export function generateMetadata(): Metadata {
  const { NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } = getPublicEnv();
  const ogImageUrl = new URL(BRAND.ogImage.src, NEXT_PUBLIC_SITE_URL).toString();

  return {
    metadataBase: new URL(NEXT_PUBLIC_SITE_URL),
    title: {
      default: `${BRAND.name} — ${BRAND.tagline}`,
      template: `%s | ${BRAND.name}`,
    },
    description: BRAND.description,
    applicationName: BRAND.name,
    icons: {
      icon: [
        { url: "/favicon.ico" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    manifest: "/site.webmanifest",
    ...(NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { verification: { google: NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
      : {}),
    openGraph: {
      type: "website",
      siteName: BRAND.name,
      title: `${BRAND.name} — ${BRAND.tagline}`,
      description: BRAND.description,
      url: NEXT_PUBLIC_SITE_URL,
      images: [
        {
          url: ogImageUrl,
          width: BRAND.ogImage.width,
          height: BRAND.ogImage.height,
          alt: BRAND.ogImage.alt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${BRAND.name} — ${BRAND.tagline}`,
      description: BRAND.description,
      images: [ogImageUrl],
    },
  };
}

export const viewport: Viewport = {
  themeColor: BRAND.colors.deepNavy,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const { NEXT_PUBLIC_CF_ANALYTICS_TOKEN } = getPublicEnv();

  return (
    // Tolerate browser-extension attribute injections (e.g. crxemulator) on root elements before hydration
    <html
      lang="en"
      suppressHydrationWarning
      className={`${outfit.variable} ${workSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="bg-background text-foreground flex min-h-full flex-col"
      >
        {children}
        {NEXT_PUBLIC_CF_ANALYTICS_TOKEN ? (
          <Script
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: NEXT_PUBLIC_CF_ANALYTICS_TOKEN })}
            strategy="afterInteractive"
          />
        ) : null}
      </body>
    </html>
  );
}
