import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "PGPilot — Owner Studio",
  description: "Manage your PG properties, tenants, rent and operations.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "PGPilot", statusBarStyle: "default" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
