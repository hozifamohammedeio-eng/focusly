import { notFound } from "next/navigation";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { sections, type Section } from "../model";
import { SectionView } from "../views";

export const dynamic = "force-dynamic";
export default async function Page({params}:{params:Promise<{section:string}>}) {
 if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
 const {section}=await params;
 if (!sections.includes(section as Section)) notFound();
 return <SectionView section={section as Section}/>;
}
