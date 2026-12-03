import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    path.join(__dirname, "index.html"),
    path.join(__dirname, "src/**/*.{js,ts,jsx,tsx}"),
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        card: "#FFFFFF",
        hairline: "#E2E8F0",
        brand: {
          50: "#F0F7FF",
          100: "#E0EFFE",
          200: "#BAE0FD",
          300: "#7DD3FC",
          400: "#38BDF8",
          500: "#0284C7",
          600: "#0066CC",
          700: "#004C99",
          800: "#1E293B",
          900: "#0F172A"
        },
        erp: {
          navy: "#0F172A",
          sidebar: "#FFFFFF",
          border: "#E2E8F0",
          hover: "#F1F5F9",
          active: "#EFF6FF",
          accent: "#0066CC"
        },
        status: {
          alert: "#DC2626",
          alertBg: "#FEF2F2",
          watch: "#D97706",
          watchBg: "#FFFBEB",
          stable: "#059669",
          stableBg: "#ECFDF5",
          pass: "#16A34A",
          passBg: "#F0FDF4",
          review: "#2563EB",
          reviewBg: "#EFF6FF"
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'Menlo', 'monospace'],
      },
      boxShadow: {
        '2xs': "0 1px 2px 0 rgba(15, 23, 42, 0.04)",
        soft: "0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.03)",
        card: "0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)",
        dropdown: "0 10px 15px -3px rgba(15, 23, 42, 0.08), 0 4px 6px -4px rgba(15, 23, 42, 0.03)"
      }
    },
  },
  plugins: [],
}
