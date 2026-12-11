import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PGPilot — Discover. Manage. Grow.",
  description: "India-first PG management SaaS and accommodation marketplace. Manage properties, tenants, payments, and bookings in one place.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
