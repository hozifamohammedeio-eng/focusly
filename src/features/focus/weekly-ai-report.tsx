"use client";

import {
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";
import { phase2, subjectLabel } from "@/features/i18n/phase2";
import { latinDigits } from "@/lib/format/latin";
import { arabicCount, minuteCount } from "@/features/i18n/plural";
import { dateAdd, dayInZone, formatRange } from "@/features/planning/logic";
import frame from "@/styles/pages.module.css";
import styles from "./weekly-report.module.css";

type Locale = "ar" | "en";

type DayMetric = {
  date: string;
  minutes: number;
};

type SubjectMetric = {
  name: string;
  minutes: number;
  percent: number;
};

type ReportMetrics = {
  total_minutes?: number;
  previous_minutes?: number;
  change_minutes?: number;
  change_percent?: number | null;
  focus_sessions?: number;
  completed_tasks?: number;
  active_days?: number;
  weekly_goal_minutes?: number;
  goal_achievement_percent?: number;
  best_day?: DayMetric | null;
  least_day?: DayMetric | null;
  subjects?: SubjectMetric[];
};

type GeneratedReport = {
  headline?: string;
  summary?: string;
  highlights?: string[];
  attention?: string[];
  next_week?: string[];
  guardian_note?: string;
  metrics?: ReportMetrics;
};

type ReportRow = {
  source_summary?: { days?: { date: string; minutes: number }[] };
  id?: string;
  generated_at?: string;
  period_start?: string;
  period_end?: string;
  report?: GeneratedReport;
};

type FunctionResponse = {
  cached?: boolean;
  report?: ReportRow;
  error?: string;
};

/** "Other" is what the report function stored for study time without a subject. */
function subjectName(name: string, ar: boolean) {
  return name === "Other" ? (ar ? "بدون مادة" : "No subject") : name;
}

/** Three short facts from the saved report. A fact the report doesn't have is left out, never filled in. */
export function reportSummary(content: GeneratedReport, ar: boolean): [string, string][] {
  const best = content.metrics?.best_day;
  const top = [...(content.metrics?.subjects ?? [])].sort((a, b) => b.minutes - a.minutes)[0];
  const next = content.next_week?.[0];
  const rows: [string, string][] = [];
  if (best && best.minutes > 0) {
    const day = new Intl.DateTimeFormat(ar ? "ar-EG-u-nu-latn" : "en-US", { weekday: "long" }).format(new Date(`${best.date}T12:00:00`));
    rows.push([ar ? "أقوى يوم" : "Strongest day", `${day}${ar ? "،" : ","} ${formatMinutes(best.minutes, ar)}`]);
  }
  if (top && top.minutes > 0) rows.push([ar ? "أكثر مادة" : "Top subject", subjectLabel(phase2[ar ? "ar" : "en"], subjectName(top.name, ar))]);
  if (next) rows.push([ar ? "للأسبوع القادم" : "For next week", next]);
  return rows;
}

function formatMinutes(
  minutes: number | undefined,
  ar: boolean,
) {
  const value = minutes ?? 0;

  const hours = Math.floor(value / 60);
  const mins = value % 60;

  if (hours === 0) {
    return minuteCount(mins, ar ? "ar" : "en");
  }

  if (mins === 0) {
    return ar
      ? `${hours} س`
      : `${hours}h`;
  }

  return ar
    ? `${hours} س ${mins} د`
    : `${hours}h ${mins}m`;
}

/**
 * What the report covers. The function counts back exactly 7 × 24 hours, so its window starts in the middle of an eighth
 * day, while its day-by-day numbers are the seven dates up to today. The card names those seven dates. Only when time was
 * recorded on the part of the eighth day does it name the window with its hours, because the total then includes it.
 */
export function reportPeriod(row: ReportRow, ar: boolean, zone = Intl.DateTimeFormat().resolvedOptions().timeZone): string | null {
  const start = Date.parse(row.period_start ?? ""), end = Date.parse(row.period_end ?? "");
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  const locale = ar ? "ar-EG-u-nu-latn" : "en-US", days = row.source_summary?.days ?? [];
  const { total_minutes: total = 0, focus_sessions: sessions = 0 } = row.report?.metrics ?? {};
  // Each session is rounded on its own in the daily numbers: half a minute per session is not a missing session.
  const outside = days.length > 0 && total - days.reduce((sum, day) => sum + day.minutes, 0) > (sessions + 1) / 2;
  if (outside) return new Intl.DateTimeFormat(latinDigits(locale), { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: zone })
    .formatRange(start, end).replace(/[\u00a0\u2009\u202f]/g, " ");
  const last = days.at(-1)?.date ?? dayInZone(end, zone);
  return formatRange(days[0]?.date ?? dateAdd(last, -6), last, locale);
}

/** More or less than the week before, in words: "أكثر بدقيقتين", "أقل بـ35 دقيقة". */
export function changeText(change: number, ar: boolean): string {
  const size = Math.abs(change);
  if (!ar) return change === 0 ? "No change" : `${change > 0 ? "+" : "-"}${formatMinutes(size, ar)}`;
  if (change === 0) return "بدون تغيير";
  return `${change > 0 ? "أكثر" : "أقل"} ${size === 1 ? "بدقيقة واحدة" : size === 2 ? "بدقيقتين" : `بـ${formatMinutes(size, ar)}`}`;
}

function formatDate(
  date: string | undefined,
  ar: boolean,
) {
  if (!date) return "—";

  const parsed =
    new Date(`${date}T12:00:00`);

  return new Intl.DateTimeFormat(
    ar ? "ar-EG-u-nu-latn" : "en-US",
    {
      weekday: "long",
      day: "numeric",
      month: "short",
    },
  ).format(parsed);
}

function MetricCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="fx-inset p-4">
      <p className="text-xs muted">
        {label}
      </p>

      <p className="mt-2 text-xl font-semibold">
        {value}
      </p>

      {note ? (
        <p className="mt-1 text-xs muted">
          {note}
        </p>
      ) : null}
    </div>
  );
}

function ReportList({
  title,
  items,
}: {
  title: string;
  items: string[] | undefined;
}) {
  if (!items?.length) {
    return null;
  }

  return (
    <section className="fx-inset p-4">
      <h3 className="mb-3 font-semibold">
        {title}
      </h3>

      <ul className="space-y-2">
        {items.map((item, index) => (
          <li
            key={`${index}-${item}`}
            className="flex gap-3 text-sm leading-6 muted"
          >
            <span
              aria-hidden="true"
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]"
            />

            <span>
              {item}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SubjectDistribution({
  subjects,
  ar,
}: {
  subjects: SubjectMetric[] | undefined;
  ar: boolean;
}) {
  if (!subjects?.length) {
    return null;
  }

  return (
    <section className="fx-inset p-5">
      <h3 className="font-semibold">
        {ar
          ? "توزيع وقت الدراسة"
          : "Study time distribution"}
      </h3>

      <div className="mt-5 space-y-4">
        {subjects.map((subject) => (
          <div key={subjectName(subject.name, ar)}>
            <div className="mb-2 flex items-center justify-between gap-4 text-sm">
              <bdi className="font-medium">{subjectName(subject.name, ar)}</bdi>

              <span className="muted">
                {subject.percent}% ·{" "}
                {formatMinutes(
                  subject.minutes,
                  ar,
                )}
              </span>
            </div>

            <div className="lq-tube lq-flat">
              <span
                style={{
                  inlineSize: `${Math.min(
                    100,
                    Math.max(
                      0,
                      subject.percent,
                    ),
                  )}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function PdfList({
  title,
  items,
}: {
  title: string;
  items: string[] | undefined;
}) {
  if (!items?.length) {
    return null;
  }

  return (
    <section
      style={{
        border:
          "1px solid var(--fx-edge)",
        borderRadius: "16px",
        padding: "18px",
        marginTop: "16px",
      }}
    >
      <h3
        style={{
          margin: "0 0 12px",
          fontSize: "18px",
          fontWeight: 700,
        }}
      >
        {title}
      </h3>

      <ul
        style={{
          margin: 0,
          paddingInlineStart: "22px",
        }}
      >
        {items.map(
          (item, index) => (
            <li
              key={`${index}-${item}`}
              style={{
                marginBottom: "8px",
                lineHeight: 1.7,
                fontSize: "14px",
              }}
            >
              {item}
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

function PdfReport({
  content,
  ar,
  generatedAt,
}: {
  content: GeneratedReport;
  ar: boolean;
  generatedAt: string | undefined;
}) {
  const metrics = content.metrics;

  const generatedLabel =
    generatedAt
      ? new Intl.DateTimeFormat(
          ar ? "ar-EG-u-nu-latn" : "en-US",
          {
            dateStyle: "medium",
            timeStyle: "short",
          },
        ).format(
          new Date(generatedAt),
        )
      : "";

  const change =
    metrics?.change_minutes ?? 0;

  return (
    <div
      dir={ar ? "rtl" : "ltr"}
      style={{
        width: "794px",
        backgroundColor: "var(--fx-raised)",
        color: "var(--fx-ink)",
        padding: "42px",
        fontFamily:
          "Arial, Tahoma, sans-serif",
        lineHeight: 1.6,
      }}
    >
      <div
        style={{
          borderBottom:
            "2px solid var(--fx-ink)",
          paddingBottom: "20px",
          marginBottom: "24px",
        }}
      >
        <div
          style={{
            fontSize: "15px",
            fontWeight: 700,
            marginBottom: "6px",
          }}
        >
          FOCUSLY
        </div>

        <h1
          style={{
            fontSize: "30px",
            margin: "0 0 8px",
          }}
        >
          {ar
            ? "التقرير الأسبوعي للدراسة"
            : "Weekly Study Report"}
        </h1>

        {generatedLabel ? (
          <p
            style={{
              margin: 0,
              fontSize: "13px",
              color: "var(--fx-muted)",
            }}
          >
            {ar
              ? `تم إنشاء التقرير: ${generatedLabel}`
              : `Generated: ${generatedLabel}`}
          </p>
        ) : null}
      </div>

      <section
        style={{
          border:
            "1px solid var(--fx-edge)",
          borderRadius: "16px",
          padding: "20px",
        }}
      >
        <h2
          style={{
            margin: "0 0 10px",
            fontSize: "24px",
          }}
        >
          {content.headline ||
            (ar
              ? "ملخص الأسبوع"
              : "Weekly summary")}
        </h2>

        {content.summary ? (
          <p
            style={{
              margin: 0,
              color: "var(--fx-ink)",
              fontSize: "15px",
            }}
          >
            {content.summary}
          </p>
        ) : null}
      </section>

      {metrics ? (
        <>
          <h2
            style={{
              margin:
                "28px 0 12px",
              fontSize: "20px",
            }}
          >
            {ar
              ? "أرقام الأسبوع"
              : "This week at a glance"}
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "1fr 1fr",
              gap: "12px",
            }}
          >
            <PdfMetric
              label={
                ar
                  ? "إجمالي الدراسة"
                  : "Study time"
              }
              value={formatMinutes(
                metrics.total_minutes,
                ar,
              )}
            />

            <PdfMetric
              label={
                ar
                  ? "تحقيق الهدف الأسبوعي"
                  : "Weekly goal"
              }
              value={`${metrics.goal_achievement_percent ?? 0}%`}
            />

            <PdfMetric
              label={
                ar
                  ? "أيام الدراسة"
                  : "Active study days"
              }
              value={`${metrics.active_days ?? 0} / 7`}
            />

            <PdfMetric
              label={
                ar
                  ? "المهام المكتملة"
                  : "Completed tasks"
              }
              value={`${metrics.completed_tasks ?? 0}`}
            />

            <PdfMetric
              label={
                ar
                  ? "جلسات التركيز"
                  : "Focus sessions"
              }
              value={`${metrics.focus_sessions ?? 0}`}
            />

            <PdfMetric
              label={
                ar
                  ? "مقارنة بالأسبوع السابق"
                  : "Vs previous week"
              }
              value={
                changeText(change, ar)
              }
            />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "1fr 1fr",
              gap: "12px",
              marginTop: "12px",
            }}
          >
            <PdfMetric
              label={
                ar
                  ? "أعلى يوم دراسة"
                  : "Strongest study day"
              }
              value={formatDate(
                metrics.best_day?.date,
                ar,
              )}
              note={formatMinutes(
                metrics.best_day
                  ?.minutes,
                ar,
              )}
            />

            <PdfMetric
              label={
                ar
                  ? "أقل يوم دراسة"
                  : "Lowest study day"
              }
              value={formatDate(
                metrics.least_day?.date,
                ar,
              )}
              note={formatMinutes(
                metrics.least_day
                  ?.minutes,
                ar,
              )}
            />
          </div>

          {metrics.subjects?.length ? (
            <section
              style={{
                marginTop: "20px",
                border:
                  "1px solid var(--fx-edge)",
                borderRadius: "16px",
                padding: "18px",
              }}
            >
              <h3
                style={{
                  margin:
                    "0 0 16px",
                  fontSize: "18px",
                }}
              >
                {ar
                  ? "توزيع وقت الدراسة"
                  : "Study time distribution"}
              </h3>

              {metrics.subjects.map(
                (subject) => (
                  <div
                    key={
                      subjectName(subject.name, ar)
                    }
                    style={{
                      marginBottom:
                        "14px",
                    }}
                  >
                    <div
                      style={{
                        display:
                          "flex",
                        justifyContent:
                          "space-between",
                        gap: "20px",
                        fontSize:
                          "14px",
                        marginBottom:
                          "6px",
                      }}
                    >
                      <strong><bdi>{subjectName(subject.name, ar)}</bdi></strong>

                      <span>
                        {
                          subject.percent
                        }
                        % ·{" "}
                        {formatMinutes(
                          subject.minutes,
                          ar,
                        )}
                      </span>
                    </div>

                    <div
                      style={{
                        height: "8px",
                        borderRadius:
                          "999px",
                        backgroundColor:
                          "var(--fx-edge)",
                        overflow:
                          "hidden",
                      }}
                    >
                      <div
                        style={{
                          height:
                            "100%",
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              subject.percent,
                            ),
                          )}%`,
                          backgroundColor:
                            "var(--fx-accent-b)",
                          borderRadius:
                            "999px",
                        }}
                      />
                    </div>
                  </div>
                ),
              )}
            </section>
          ) : null}
        </>
      ) : null}

      <PdfList
        title={
          ar
            ? "أبرز نقاط الأسبوع"
            : "Weekly highlights"
        }
        items={content.highlights}
      />

      <PdfList
        title={
          ar
            ? "نقاط تحتاج إلى انتباه"
            : "Areas to watch"
        }
        items={content.attention}
      />

      <PdfList
        title={
          ar
            ? "اقتراحات الأسبوع القادم"
            : "Next week"
        }
        items={content.next_week}
      />

      {content.guardian_note ? (
        <section
          style={{
            marginTop: "16px",
            border:
              "1px solid var(--fx-edge)",
            borderRadius: "16px",
            padding: "18px",
          }}
        >
          <h3
            style={{
              margin: "0 0 10px",
              fontSize: "18px",
            }}
          >
            {ar
              ? "ملخص لولي الأمر"
              : "Guardian summary"}
          </h3>

          <p
            style={{
              margin: 0,
              fontSize: "14px",
              color: "var(--fx-ink)",
            }}
          >
            {
              content.guardian_note
            }
          </p>
        </section>
      ) : null}

      <p
        style={{
          marginTop: "28px",
          paddingTop: "16px",
          borderTop:
            "1px solid var(--fx-edge)",
          fontSize: "11px",
          color: "var(--fx-muted)",
        }}
      >
        {ar
          ? "يعتمد هذا التقرير على بيانات الدراسة المسجّلة داخل Focusly فقط، ولا يُستخدم لتقييم ذكاء الطالب أو مقارنته بطلاب آخرين."
          : "This report is based only on study activity recorded in Focusly. It does not assess intelligence or compare the student with others."}
      </p>
    </div>
  );
}

function PdfMetric({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div
      style={{
        border:
          "1px solid var(--fx-edge)",
        borderRadius: "14px",
        padding: "16px",
      }}
    >
      <div
        style={{
          color: "var(--fx-muted)",
          fontSize: "12px",
        }}
      >
        {label}
      </div>

      <div
        style={{
          marginTop: "6px",
          fontSize: "20px",
          fontWeight: 700,
        }}
      >
        {value}
      </div>

      {note ? (
        <div
          style={{
            marginTop: "4px",
            color: "var(--fx-muted)",
            fontSize: "12px",
          }}
        >
          {note}
        </div>
      ) : null}
    </div>
  );
}

export function WeeklyAiReport({
  locale,
  aiEnabled,
}: {
  locale: Locale;
  /** AI master switch, computed on the server. When false, no request to the report function is ever made. */
  aiEnabled: boolean;
}) {
  const client = createClient();

  const pdfRef =
    useRef<HTMLDivElement | null>(
      null,
    );

  const [report, setReport] =
    useState<ReportRow | null>(
      null,
    );

  const [loading, setLoading] =
    useState(false);

  const [
    downloading,
    setDownloading,
  ] = useState(false);

  const [error, setError] =
    useState<string | null>(
      aiEnabled
        ? null
        : locale === "ar"
          ? "مساعد الذكاء الاصطناعي غير متاح الآن."
          : "The AI assistant isn't available right now.",
    );

  /** The full report under the short summary. */
  const [open, setOpen] = useState(false);

  const [cached, setCached] =
    useState(false);

  const ar = locale === "ar";

  async function generateReport() {
    if (!aiEnabled) {
      setError(ar ? "مساعد الذكاء الاصطناعي غير متاح الآن." : "The AI assistant isn't available right now.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const {
        data,
        error: functionError,
      } =
        await client.functions.invoke<FunctionResponse>(
          "generate-weekly-report",
          {
            body: {
              force: true,
            },
          },
        );

      if (functionError) {
        throw functionError;
      }

      if (!data?.report) {
        throw new Error(
          data?.error ||
            "Report generation failed",
        );
      }

      setReport(data.report);
      setCached(
        Boolean(data.cached),
      );
    } catch (caught) {
      // The function answers 429 when the user's report limit is reached: an expected answer, not an error to log.
      const limited = (caught as { context?: { status?: number } } | null)?.context?.status === 429;
      if (!limited) console.error("Weekly report error", caught);
      setError(
        limited
          ? (ar ? "وصلت إلى الحد المسموح للتقارير. حاول مرة أخرى لاحقًا." : "You've reached the report limit. Please try again later.")
          : ar
            ? "تعذر إنشاء التقرير الآن. حاول مرة أخرى بعد قليل."
            : "The report could not be generated right now. Please try again shortly.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function downloadPdf() {
    if (
      !pdfRef.current ||
      !report?.report
    ) {
      return;
    }

    setDownloading(true);
    setError(null);

    try {
      const [
        html2canvasModule,
        jsPdfModule,
      ] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);

      const html2canvas =
        html2canvasModule.default;

      const { jsPDF } =
        jsPdfModule;

      // A canvas can't read a CSS variable, and a sheet to print is white whatever light the app is in.
      const paper = "#ffffff";

      const canvas =
        await html2canvas(
          pdfRef.current,
          {
            scale: 2,
            useCORS: true,
            backgroundColor: paper,
            logging: false,
            onclone: (copy: Document) => { copy.documentElement.dataset.light = "day"; },
          },
        );

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageWidth =
        pdf.internal.pageSize.getWidth();

      const pageHeight =
        pdf.internal.pageSize.getHeight();

      const margin = 8;

      const printableWidth =
        pageWidth - margin * 2;

      const printableHeight =
        pageHeight - margin * 2;

      const pixelsPerMm =
        canvas.width /
        printableWidth;

      const pageHeightPixels =
        Math.floor(
          printableHeight *
            pixelsPerMm,
        );

      let currentY = 0;
      let pageIndex = 0;

      while (
        currentY < canvas.height
      ) {
        const sliceHeight =
          Math.min(
            pageHeightPixels,
            canvas.height -
              currentY,
          );

        const pageCanvas =
          document.createElement(
            "canvas",
          );

        pageCanvas.width =
          canvas.width;

        pageCanvas.height =
          sliceHeight;

        const context =
          pageCanvas.getContext(
            "2d",
          );

        if (!context) {
          throw new Error(
            "PDF canvas unavailable",
          );
        }

        context.fillStyle = paper;

        context.fillRect(
          0,
          0,
          pageCanvas.width,
          pageCanvas.height,
        );

        context.drawImage(
          canvas,
          0,
          currentY,
          canvas.width,
          sliceHeight,
          0,
          0,
          canvas.width,
          sliceHeight,
        );

        const image =
          pageCanvas.toDataURL(
            "image/jpeg",
            0.96,
          );

        const imageHeightMm =
          sliceHeight /
          pixelsPerMm;

        if (pageIndex > 0) {
          pdf.addPage();
        }

        pdf.addImage(
          image,
          "JPEG",
          margin,
          margin,
          printableWidth,
          imageHeightMm,
        );

        currentY += sliceHeight;
        pageIndex += 1;
      }

      const date =
        new Date()
          .toISOString()
          .slice(0, 10);

      pdf.save(
        `Focusly-weekly-report-${date}.pdf`,
      );
    } catch (caught) {
      console.error(
        "PDF download error",
        caught,
      );

      setError(
        ar
          ? "تعذر إنشاء ملف PDF. حاول مرة أخرى."
          : "The PDF could not be created. Please try again.",
      );
    } finally {
      setDownloading(false);
    }
  }

  const content =
    report?.report;

  const metrics =
    content?.metrics;

  const short = content ? reportSummary(content, ar) : [];

  const generatedLabel =
    report?.generated_at
      ? new Intl.DateTimeFormat(
          ar
            ? "ar-EG-u-nu-latn"
            : "en-US",
          {
            dateStyle: "medium",
            timeStyle: "short",
          },
        ).format(
          new Date(
            report.generated_at,
          ),
        )
      : null;

  const changeMinutes =
    metrics?.change_minutes ?? 0;

  const changeLabel =
    changeText(changeMinutes, ar);

  const period = report ? reportPeriod(report, ar) : null;

  return (
    <>
      <section
        dir={ar ? "rtl" : "ltr"}
        className={`${frame.card} ${styles.report}`}
        aria-labelledby="weekly-report-title"
      >
        <div className={styles.head}>
          <div className={styles.intro}>
            <h2 id="weekly-report-title">{ar ? "تقريرك الأسبوعي" : "Your weekly report"}</h2>
            <p>
              {period
                ? period
                : ar ? "ملخص واضح لك ولولي أمرك عن آخر 7 أيام." : "A clear summary of the last 7 days, for you and your guardian."}
            </p>
          </div>
          <div className={styles.actions}>
            {content ? (
              <button type="button" className="lq-b" onClick={downloadPdf} disabled={downloading || loading}>
                {downloading ? ar ? "جارٍ تجهيز PDF..." : "Preparing PDF..." : ar ? "تنزيل PDF" : "Download PDF"}
              </button>
            ) : null}
            <button type="button" className={content ? "lq-b" : "lq-b lq-p"} onClick={generateReport} disabled={loading || downloading}>
              {loading ? ar ? "جارٍ التحليل..." : "Analyzing..." : content ? ar ? "تحديث" : "Refresh" : ar ? "إنشاء التقرير" : "Create report"}
            </button>
          </div>
        </div>

        {error ? <p role="alert" className={styles.error}>{error}</p> : null}

        {content ? (
          <>
            {short.length ? (
              <div role="status"><dl className={styles.short}>
                {short.map(([label, value]) => <div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>)}
              </dl></div>
            ) : null}
            <p className={styles.note}>
              {ar
                ? "يعتمد التقرير فقط على البيانات المسجّلة داخل Focusly، ولا يقيّم ذكاء الطالب أو قدراته الشخصية ولا يقارنه بطلاب آخرين."
                : "This report only uses activity recorded in Focusly. It does not assess intelligence or personal ability and does not compare the student with others."}
            </p>
            <button type="button" className={`${frame.link} ${styles.more}`} aria-expanded={open} aria-controls="weekly-report-full" onClick={() => setOpen(!open)}>
              {open ? ar ? "إخفاء التقرير الكامل" : "Hide the full report" : ar ? "عرض التقرير كاملًا" : "Show the full report"}
            </button>
            {open ? (
              <div id="weekly-report-full" className="space-y-5">
                <section className="fx-inset p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    {cached ? (
                      <span className="muted text-xs">
                        {ar
                          ? "تقرير محفوظ"
                          : "Saved report"}
                      </span>
                    ) : null}

                    {generatedLabel ? (
                      <span className="text-xs muted">
                        {ar
                          ? `تم الإنشاء: ${generatedLabel}`
                          : `Generated: ${generatedLabel}`}
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-4 text-xl font-semibold">
                    {content.headline ||
                      (ar
                        ? "ملخص الأسبوع"
                        : "Weekly summary")}
                  </h3>

                  {content.summary ? (
                    <p className="mt-3 leading-7 muted">
                      {
                        content.summary
                      }
                    </p>
                  ) : null}
                </section>

                {metrics ? (
                  <>
                    <section>
                      <p className="mb-3 text-sm font-medium">
                        {ar
                          ? "أرقام الأسبوع"
                          : "This week at a glance"}
                      </p>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <MetricCard
                          label={
                            ar
                              ? "إجمالي الدراسة"
                              : "Study time"
                          }
                          value={formatMinutes(
                            metrics.total_minutes,
                            ar,
                          )}
                          note={
                            ar
                              ? `مقارنة بالأسبوع السابق: ${changeLabel}`
                              : `Vs previous week: ${changeLabel}`
                          }
                        />

                        <MetricCard
                          label={
                            ar
                              ? "تحقيق الهدف الأسبوعي"
                              : "Weekly goal"
                          }
                          value={`${metrics.goal_achievement_percent ?? 0}%`}
                          note={
                            ar
                              ? `الهدف: ${formatMinutes(
                                  metrics.weekly_goal_minutes,
                                  ar,
                                )}`
                              : `Goal: ${formatMinutes(
                                  metrics.weekly_goal_minutes,
                                  ar,
                                )}`
                          }
                        />

                        <MetricCard
                          label={
                            ar
                              ? "أيام الدراسة"
                              : "Active study days"
                          }
                          value={`${metrics.active_days ?? 0} / 7`}
                        />

                        <MetricCard
                          label={
                            ar
                              ? "المهام المكتملة"
                              : "Completed tasks"
                          }
                          value={`${metrics.completed_tasks ?? 0}`}
                          note={
                            ar
                              ? arabicCount(metrics.focus_sessions ?? 0, { one: "جلسة تركيز واحدة", two: "جلستا تركيز", few: "جلسات تركيز", many: "جلسة تركيز" })
                              : `${metrics.focus_sessions ?? 0} focus sessions`
                          }
                        />
                      </div>
                    </section>

                    <div className="grid gap-5 lg:grid-cols-2">
                      <section className="fx-inset p-5">
                        <p className="text-sm muted">
                          {ar
                            ? "أعلى يوم دراسة"
                            : "Strongest study day"}
                        </p>

                        <p className="mt-2 text-lg font-semibold">
                          {formatDate(
                            metrics.best_day
                              ?.date,
                            ar,
                          )}
                        </p>

                        <p className="mt-1 text-sm muted">
                          {formatMinutes(
                            metrics.best_day
                              ?.minutes,
                            ar,
                          )}
                        </p>
                      </section>

                      <section className="fx-inset p-5">
                        <p className="text-sm muted">
                          {ar
                            ? "أقل يوم دراسة"
                            : "Lowest study day"}
                        </p>

                        <p className="mt-2 text-lg font-semibold">
                          {formatDate(
                            metrics.least_day
                              ?.date,
                            ar,
                          )}
                        </p>

                        <p className="mt-1 text-sm muted">
                          {formatMinutes(
                            metrics.least_day
                              ?.minutes,
                            ar,
                          )}
                        </p>
                      </section>
                    </div>

                    <SubjectDistribution
                      subjects={
                        metrics.subjects
                      }
                      ar={ar}
                    />
                  </>
                ) : null}

                <div className="grid gap-5 lg:grid-cols-2">
                  <ReportList
                    title={
                      ar
                        ? "أبرز نقاط الأسبوع"
                        : "Weekly highlights"
                    }
                    items={
                      content.highlights
                    }
                  />

                  <ReportList
                    title={
                      ar
                        ? "نقاط تحتاج إلى انتباه"
                        : "Areas to watch"
                    }
                    items={
                      content.attention
                    }
                  />
                </div>

                <ReportList
                  title={
                    ar
                      ? "اقتراحات الأسبوع القادم"
                      : "Next week"
                  }
                  items={
                    content.next_week
                  }
                />

                {content.guardian_note ? (
                  <section className="fx-inset p-5">
                    <p className="muted mb-1 text-sm">
                      {ar
                        ? "ملخص لولي الأمر"
                        : "Guardian summary"}
                    </p>

                    <p className="leading-7 muted">
                      {
                        content.guardian_note
                      }
                    </p>
                  </section>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      {/* In <body>: inside the page wrapper (which is transformed) "fixed" is relative to the page, and in RTL the
          off-screen offset became ~10000px of horizontal scroll. */}
      {content ? createPortal(
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: "-10000px",
            top: 0,
            zIndex: -1,
            pointerEvents: "none",
          }}
        >
          <div ref={pdfRef}>
            <PdfReport
              content={content}
              ar={ar}
              generatedAt={
                report?.generated_at
              }
            />
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
