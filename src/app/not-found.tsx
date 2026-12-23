"use client";

import { MessagePage } from "@/components/layout/message-page";
import { ButtonLink } from "@/components/ui/button";
import { useLocale } from "@/features/i18n/locale-provider";

const copy = {
  en: { title: "Page not found", text: "The page you requested does not exist.", home: "Return home" },
  ar: { title: "الصفحة غير موجودة", text: "الصفحة التي طلبتها غير موجودة.", home: "الصفحة الرئيسية" },
} as const;

export default function NotFound() {
  const t = copy[useLocale().locale];
  return <MessagePage level={0.06} eyebrow="404" title={t.title} text={t.text}><ButtonLink href="/">{t.home}</ButtonLink></MessagePage>;
}
