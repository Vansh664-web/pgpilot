import type { Metadata } from "next";
import StudioLayoutClient from "./studio-layout-client";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <StudioLayoutClient>{children}</StudioLayoutClient>;
}
