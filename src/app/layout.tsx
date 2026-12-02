import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fresh & Fold Laundry — Admin",
  description: "Business management portal for Fresh & Fold Laundry",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-800 antialiased">{children}</body>
    </html>
  );
}
