"use client";

import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";
import { useCopy } from "@/features/i18n/use-copy";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useCopy();
  return <MessagePage level={0.2} title={t.unavailableTitle} text={t.unavailableText}><Button onClick={reset}>{t.retry}</Button></MessagePage>;
}
