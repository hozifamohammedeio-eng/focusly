"use client";
import { Button, ButtonLink } from "@/components/ui/button";
import { useCopy } from "@/features/i18n/use-copy";
import { MessagePage } from "./message-page";
import { SiteHeader } from "./site-header";
export function ServiceState() {
  const t = useCopy();
  return (
    <>
      <SiteHeader />
      <MessagePage inApp level={0.2} title={t.unavailableTitle} text={t.unavailableText}>
        <Button onClick={() => window.location.reload()}>{t.retry}</Button>
        <ButtonLink href="/login" variant="secondary">{t.login}</ButtonLink>
      </MessagePage>
    </>
  );
}
