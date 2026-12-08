import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Toaster } from "sonner";
import { LiquidBackground } from "@/components/ui/liquid-background";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: {
    default: "PatchPilot — Vulnerability Management & SDLC Security",
    template: "%s | PatchPilot",
  },
  description:
    "Enterprise vulnerability management, CVSS triage, role-based access control, and secure development lifecycle platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} dark h-full antialiased`}
    >
      <body className="min-h-full text-stone-100 selection:bg-champagne-300/30 selection:text-white">
        <LiquidBackground />
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          richColors
          toastOptions={{
            className:
              "!rounded-2xl !border !border-white/10 !bg-stone-900/75 !text-stone-100 !shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_50px_-12px_rgba(0,0,0,0.7)] !backdrop-blur-2xl",
          }}
        />
      </body>
    </html>
  );
}
