import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", weight: ["500", "600", "700", "800"] });
const body = Manrope({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700", "800"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "FUNDWISE — your personal mutual fund intelligence",
  description: "Understand your money without understanding financial jargon. Live NAVs, benchmark comparisons and a plain-language weekly report written by Gemini.",
};

export const viewport: Viewport = { themeColor: "#0b0c0b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body className={`${display.variable} ${body.variable} ${mono.variable} min-h-dvh antialiased`}>{children}</body>
    </html>
  );
}
