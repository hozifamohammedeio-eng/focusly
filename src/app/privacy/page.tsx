import type { Metadata } from "next";
import { LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy — Focusly",
  alternates: { canonical: "https://focusly-beige.vercel.app/privacy" },
};

export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
