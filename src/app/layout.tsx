import type { Metadata, Viewport } from "next";
import { Montserrat, Playfair_Display } from "next/font/google";
import { siteUrl, SITE_DESCRIPTION } from "@/lib/site";
import "./globals.css";

const display = Playfair_Display({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Montserrat({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Fresh & Fold Laundry — Laundry, Dry Cleaning & Ironing", template: "%s · Fresh & Fold Laundry" },
  description: SITE_DESCRIPTION,
  keywords: ["laundry", "dry cleaning", "ironing", "wash and fold", "laundry pickup and delivery"],
  applicationName: "Fresh & Fold Laundry",
  appleWebApp: { title: "Fresh & Fold", statusBarStyle: "default" },
  openGraph: {
    type: "website",
    siteName: "Fresh & Fold Laundry",
    images: [{ url: "/logo-wide-sm.jpg", alt: "Fresh & Fold Laundry" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#163f29",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="bg-cream text-slate-800 antialiased">{children}</body>
    </html>
  );
}
