import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { LabProvider, LabShell } from "./lab-shell";

export const dynamic = "force-dynamic";
export default function Layout({children}:{children:ReactNode}) {
 if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
 return <LabProvider><LabShell>{children}</LabShell></LabProvider>;
}
