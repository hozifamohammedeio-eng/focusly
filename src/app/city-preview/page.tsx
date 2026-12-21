import { notFound } from "next/navigation";
import { cityPreviewEnabled } from "@/features/city3d/flag";
import { City3DPreview } from "@/features/city3d/city3d-preview";
import { DEMO, type TimeOfDay } from "@/features/city3d/model";

export const metadata = { title: "City 3D preview", robots: { index: false, follow: false } };

const TODS: Record<string, TimeOfDay> = { day: 0, sunset: 1, night: 2 };

/** Local development only, flag on, demo data only: /city-preview?demo=empty|mid|full&tod=day|sunset|night&intro=0&lang=en */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!cityPreviewEnabled()) notFound();
  const q = await searchParams;
  const demo = q.demo === "empty" || q.demo === "full" ? q.demo : "mid";
  const locale = q.lang === "en" ? "en" : "ar";
  return <City3DPreview locale={locale} demo={demo satisfies keyof typeof DEMO} tod={q.tod ? TODS[q.tod] ?? null : null} intro={q.intro !== "0"} />;
}
