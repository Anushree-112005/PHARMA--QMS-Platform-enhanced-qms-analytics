/**
 * Pharma Intelligence Panel — Design Tokens
 * Measured and structured conforming to Blueprint Section 13.
 * Light, modern, enterprise pharma aesthetics.
 */

export const designTokens = {
  typography: {
    fontSans: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontMono: "'JetBrains Mono', Consolas, 'Courier New', monospace",
    sizes: {
      heroHeading: "2.75rem", // 44px
      sectionHeading: "1.875rem", // 30px
      cardTitle: "1.125rem", // 18px
      bodyText: "0.875rem", // 14px
      tableText: "0.8125rem", // 13px
      eyebrow: "0.75rem" // 12px
    },
    lineHeights: {
      tight: 1.15,
      normal: 1.5,
      relaxed: 1.625
    },
    letterSpacing: {
      tight: "-0.025em",
      normal: "0em",
      wide: "0.05em",
      eyebrow: "0.08em"
    }
  },
  colors: {
    canvas: "#F8FAFC", // Off-white canvas
    card: "#FFFFFF", // Pure-white cards
    hairline: "#E2E8F0", // Hairline 1px border
    text: {
      primary: "#0F172A",
      secondary: "#475569",
      muted: "#94A3B8"
    },
    brand: {
      primary: "#4F46E5", // Confident Indigo accent
      hover: "#4338CA",
      subtle: "#EEF2FF"
    },
    status: {
      alert: { text: "#B91C1C", bg: "#FEE2E2", border: "#FCA5A5" },
      watch: { text: "#B45309", bg: "#FEF3C7", border: "#FCD34D" },
      stable: { text: "#047857", bg: "#D1FAE5", border: "#6EE7B7" },
      pass: { text: "#15803D", bg: "#DCFCE7", border: "#86EFAC" },
      review: { text: "#C2410C", bg: "#FFEDD5", border: "#FDBA74" },
      validated: { text: "#4338CA", bg: "#EEF2FF", border: "#C7D2FE" }
    }
  },
  radii: {
    sm: "6px",
    md: "8px",
    lg: "12px",
    xl: "16px",
    full: "9999px"
  },
  shadows: {
    soft: "0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.04)",
    card: "0 4px 6px -1px rgba(0, 0, 0, 0.03), 0 2px 4px -2px rgba(0, 0, 0, 0.03)",
    elevated: "0 10px 15px -3px rgba(0, 0, 0, 0.04), 0 4px 6px -4px rgba(0, 0, 0, 0.04)",
    aiGlow: "0 0 15px -3px rgba(79, 70, 229, 0.15)"
  },
  layout: {
    maxWidth: "1440px",
    headerHeight: "64px",
    sidebarWidth: "260px"
  }
} as const;
