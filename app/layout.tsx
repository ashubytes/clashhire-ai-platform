import type { Metadata } from "next";
import "./globals.css";
import "./admin-recruiter.css";

export const metadata: Metadata = {
  title: "ClashHire — Practice. Compete. Get Hired.",
  description: "AI interview practice, modern hiring workflows, and live coding battles in one place.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
