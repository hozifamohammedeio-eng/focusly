import { notFound } from "next/navigation";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { QAPreview } from "./preview";
export const dynamic = "force-dynamic";
export default function Page() {
 if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
 return <QAPreview />;
}
