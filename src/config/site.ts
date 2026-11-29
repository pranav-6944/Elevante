export const BRAND = {
  name: "ELEVANTE",
  legalName: "ELEVANTE Digital Solutions",
  tagline: "Digital Solutions Agency",
  description:
    "ELEVANTE is a digital solutions agency building websites, 3D web experiences, full-stack apps, AI workflows, data analytics, and strategic brand design.",
  colors: {
    deepNavy: "#17264F",
    tealBlue: "#245B70",
    growthGreen: "#319C78",
    warmOffWhite: "#F5F6F2",
    white: "#FFFFFF",
    gradient: "linear-gradient(100deg, #17264F 0%, #245B70 52%, #319C78 100%)",
  },
  logos: {
    mark: { src: "/logos/Logo.png", width: 818, height: 613, alt: "ELEVANTE emblem" },
    horizontal: {
      src: "/logos/Horizontal-E-Logo.png",
      width: 2110,
      height: 527,
      alt: "ELEVANTE horizontal logo",
    },
    vertical: {
      src: "/logos/Vertical-E-Logo.png",
      width: 1296,
      height: 929,
      alt: "ELEVANTE vertical logo",
    },
  },
  ogImage: {
    src: "/images/og-cover.png",
    width: 1200,
    height: 630,
    alt: "ELEVANTE — Websites, 3D Web, AI Systems, Data Analytics & Brand Design",
  },
} as const;
