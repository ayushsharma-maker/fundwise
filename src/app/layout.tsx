import type { Metadata, Viewport } from "next";
import "./globals.css";

// Fonts load from Google Fonts at runtime (more reliable than build-time next/font downloads on CI).
const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=JetBrains+Mono:wght@400;500&family=Manrope:wght@400..800&display=swap";

export const metadata: Metadata = {
  title: "FUNDWISE — your personal mutual fund intelligence",
  description: "Understand your money without understanding financial jargon. Live NAVs, benchmark comparisons and a plain-language weekly report written by Gemini.",
};

export const viewport: Viewport = { themeColor: "#0b0c0b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS_URL} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
