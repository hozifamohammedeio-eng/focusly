"use client";
import { useLocale } from "@/features/i18n/locale-provider";
import { phase3 } from "@/features/i18n/phase3";
import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = phase3[useLocale().locale];
  return <MessagePage inApp level={0.2} title={t.loadError}><Button onClick={reset}>{t.retry}</Button></MessagePage>;
}
