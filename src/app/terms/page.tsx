import type { Metadata } from "next";
import { LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of use — Focusly",
  alternates: { canonical: "https://focusly-beige.vercel.app/terms" },
};

export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
