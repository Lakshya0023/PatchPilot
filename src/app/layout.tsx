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
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full text-ink selection:bg-ink selection:text-on-primary">
        <LiquidBackground />
        {children}
        <Toaster
          theme="light"
          position="bottom-right"
          toastOptions={{
            className:
              "!rounded-2xl !border !border-line !bg-canvas !text-ink",
          }}
        />
      </body>
    </html>
  );
}
