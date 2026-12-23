"use client";

import { ButtonLink } from "@/components/ui/button";
import { useLocale } from "@/features/i18n/locale-provider";

const copy = {
  en: { title: "Page not found", text: "The page you requested does not exist.", home: "Return home" },
  ar: { title: "الصفحة غير موجودة", text: "الصفحة التي طلبتها غير موجودة.", home: "الصفحة الرئيسية" },
} as const;

export default function NotFound() {
  const t = copy[useLocale().locale];
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="surface w-full max-w-md p-8 text-center">
        <p className="eyebrow">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{t.title}</h1>
        <p className="muted mt-3">{t.text}</p>
        <ButtonLink className="mt-6" href="/">{t.home}</ButtonLink>
      </div>
    </main>
  );
}
