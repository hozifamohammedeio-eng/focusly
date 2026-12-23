"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Dialog } from "@/components/ui/dialog";
import { formatTime } from "@/features/planning/logic";
import styles from "@/features/planning/planning.module.css";
import { isolate } from "@/lib/format/bidi";
import type { Database } from "@/types/database";
import { deleteScheduleItem, saveScheduleItem } from "./actions";
import { PushNotifications } from "./push-notifications";

type Item = Database["public"]["Tables"]["study_schedule_items"]["Row"];
type Subject = Database["public"]["Tables"]["subjects"]["Row"];
const weekdayOrder =
  [
    6,
    0,
    1,
    2,
    3,
    4,
    5,
  ];
const copy = {
  ar: {
    change: "تعديل",
    dismiss: "إغلاق",
    noTime: "بدون وقت محدد",
    removeTitle: "حذف الموعد",
    title:
      "جدول الدروس والمحاضرات",
    subtitle:
      "احتفظ بمواعيد دروسك ومحاضراتك المتكررة في مكان واحد.",
    add:
      "إضافة موعد",
    edit:
      "تعديل الموعد",
    name:
      "اسم الدرس أو المحاضرة",
    subject:
      "المادة",
    noSubject:
      "بدون مادة محددة",
    kind:
      "نوع الموعد",
    lesson:
      "درس",
    lecture_release:
      "موعد محاضرة",
    day:
      "اليوم",
    time:
      "الوقت",
    optionalTime:
      "اختياري إذا لم يكن للمحاضرة وقت ثابت",
    reminder:
      "التذكير",
    noReminder:
      "بدون تذكير",
    atTime:
      "وقت الموعد",
    before15:
      "قبل 15 دقيقة",
    before30:
      "قبل 30 دقيقة",
    before60:
      "قبل ساعة",
    before120:
      "قبل ساعتين",
    beforeDay:
      "قبل يوم",
    notification:
      "فعّل التذكير لهذا الموعد",
    notificationNote:
      "سيُحفظ اختيار التذكير مع هذا الموعد.",
    save:
      "حفظ",
    saving:
      "جارٍ الحفظ…",
    cancel:
      "إلغاء",
    remove:
      "حذف",
    empty:
      "لا توجد مواعيد بعد. أضف أول درس أو محاضرة.",
    saved:
      "تم حفظ الموعد.",
    deleted:
      "تم حذف الموعد.",
    invalid:
      "راجع البيانات المكتوبة.",
    expired:
      "انتهت الجلسة. سجّل الدخول مرة أخرى.",
    saveError:
      "حدث خطأ أثناء الحفظ.",
    notFound:
      "الموعد غير موجود.",
    confirmDelete:
      "سيُحذف هذا الموعد. أكّد الحذف للمتابعة.",
    days: [
      "الأحد",
      "الاثنين",
      "الثلاثاء",
      "الأربعاء",
      "الخميس",
      "الجمعة",
      "السبت",
    ],
  },
  en: {
    change: "Edit",
    dismiss: "Close",
    noTime: "No fixed time",
    removeTitle: "Delete schedule item",
    title:
      "Lessons & Lecture Schedule",
    subtitle:
      "Keep recurring lessons and lecture releases in one place.",
    add:
      "Add schedule item",
    edit:
      "Edit schedule item",
    name:
      "Lesson or lecture name",
    subject:
      "Subject",
    noSubject:
      "No specific subject",
    kind:
      "Type",
    lesson:
      "Lesson",
    lecture_release:
      "Lecture release",
    day:
      "Day",
    time:
      "Time",
    optionalTime:
      "Optional if there is no fixed time",
    reminder:
      "Reminder",
    noReminder:
      "No reminder",
    atTime:
      "At scheduled time",
    before15:
      "15 minutes before",
    before30:
      "30 minutes before",
    before60:
      "1 hour before",
    before120:
      "2 hours before",
    beforeDay:
      "1 day before",
    notification:
      "Enable reminder for this item",
    notificationNote:
      "Your reminder preference is saved with this item.",
    save:
      "Save",
    saving:
      "Saving…",
    cancel:
      "Cancel",
    remove:
      "Delete",
    empty:
      "No schedule items yet.",
    saved:
      "Schedule item saved.",
    deleted:
      "Schedule item deleted.",
    invalid:
      "Please review the information.",
    expired:
      "Your session expired. Please sign in again.",
    saveError:
      "Could not save the item.",
    notFound:
      "Schedule item not found.",
    confirmDelete:
      "Delete this schedule item?",
    days: [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ],
  },
} as const;

/** "17:30:00" as the reader writes it: "5:30 PM", "5:30 م". */
const clock = (time: string, locale: "ar" | "en") => formatTime(`2026-01-01T${time.slice(0, 5)}:00Z`, locale, "UTC");

function ScheduleForm({ item, subjects, zone, locale, onDone, onCancel, onDelete }: {
  item: Item | null; subjects: Subject[]; zone: string; locale: "ar" | "en";
  onDone: () => void; onCancel: () => void; onDelete: () => void;
}) {
  const t = copy[locale];
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [time, setTime] = useState(item?.local_time?.slice(0, 5) || "");
  const [notify, setNotify] = useState(item?.notifications_enabled || false);
  function submit(form: FormData) {
    form.set("time_zone", zone);
    form.set("notifications_enabled", String(notify));
    start(async () => {
      const result = await saveScheduleItem(form);
      if (result.error) { setError(t[result.error]); return; }
      router.refresh();
      onDone();
    });
  }
  return (
    <form action={submit} className={styles.form}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <Field label={t.name} name="title" required maxLength={200} defaultValue={item?.title || ""} />
      <div className={styles.pair}>
        <label>
          {t.subject}
          <select className="field" name="subject_id" defaultValue={item?.subject_id || ""}>
            <option value="">{t.noSubject}</option>
            {subjects.filter((subject) => !subject.archived_at || subject.id === item?.subject_id).map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </select>
        </label>
        <label>
          {t.kind}
          <select className="field" name="kind" defaultValue={item?.kind || "lesson"}>
            <option value="lesson">{t.lesson}</option>
            <option value="lecture_release">{t.lecture_release}</option>
          </select>
        </label>
        <label>
          {t.day}
          <select className="field" name="weekday" defaultValue={String(item?.weekday ?? 6)}>
            {weekdayOrder.map((day) => <option key={day} value={day}>{t.days[day]}</option>)}
          </select>
        </label>
        <label>
          {t.time}
          <input className="field" type="time" name="local_time" value={time} aria-describedby="lesson-time-hint" onChange={(event) => {
            setTime(event.target.value);
            if (!event.target.value) setNotify(false);
          }} />
        </label>
      </div>
      <p className={styles.note} id="lesson-time-hint">{t.optionalTime}</p>
      <label>
        {t.reminder}
        <select className="field" name="remind_before_minutes" defaultValue={item?.remind_before_minutes === null ? "" : String(item?.remind_before_minutes ?? 30)}>
          <option value="">{t.noReminder}</option>
          <option value="0">{t.atTime}</option>
          <option value="15">{t.before15}</option>
          <option value="30">{t.before30}</option>
          <option value="60">{t.before60}</option>
          <option value="120">{t.before120}</option>
          <option value="1440">{t.beforeDay}</option>
        </select>
      </label>
      <label className={styles.option}>
        <input type="checkbox" checked={notify} disabled={!time} onChange={(event) => setNotify(event.target.checked)} />
        <span>
          <span>{t.notification}</span>
          <span className={styles.note}>{t.notificationNote}</span>
        </span>
      </label>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className={styles.formActions}>
        <button type="submit" className="lq-b lq-p" disabled={pending}>{pending ? t.saving : t.save}</button>
        <button type="button" className="lq-b" onClick={onCancel}>{t.cancel}</button>
        {item && <button type="button" className={`lq-b ${styles.remove}`} disabled={pending} onClick={onDelete}>{t.remove}</button>}
      </div>
    </form>
  );
}

export function ScheduleManager({ items, subjects, zone, locale }: { items: Item[]; subjects: Subject[]; zone: string; locale: "ar" | "en" }) {
  const t = copy[locale];
  const router = useRouter();
  const [editing, setEditing] = useState<Item | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [message, setMessage] = useState("");
  // Good news leaves by itself; an error stays until it is closed.
  const done = message === t.saved || message === t.deleted;
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setMessage(""), 6000);
    return () => window.clearTimeout(timer);
  }, [done]);
  const [pending, start] = useTransition();
  const subjectOf = (id: string | null) => subjects.find((subject) => subject.id === id);
  const visibleItems = weekdayOrder.flatMap((day) => items.filter((item) => item.enabled && item.weekday === day));
  const before = (minutes: number) => ({ 0: t.atTime, 15: t.before15, 30: t.before30, 60: t.before60, 120: t.before120, 1440: t.beforeDay } as Record<number, string>)[minutes] ?? `${minutes} min`;
  const closeForm = () => { setFormOpen(false); setEditing(null); };
  function remove(item: Item) {
    start(async () => {
      const result = await deleteScheduleItem(item.id);
      setDeleting(null);
      if (result.error) { setMessage(t[result.error]); return; }
      setMessage(t.deleted);
      router.refresh();
    });
  }
  /** The switch on a card saves the same item with only its reminder choice changed. */
  function setReminder(item: Item, on: boolean) {
    const form = new FormData();
    form.set("id", item.id);
    form.set("title", item.title);
    form.set("kind", item.kind);
    form.set("weekday", String(item.weekday));
    form.set("subject_id", item.subject_id ?? "");
    form.set("local_time", item.local_time?.slice(0, 5) ?? "");
    form.set("time_zone", item.time_zone || zone);
    form.set("remind_before_minutes", item.remind_before_minutes === null ? "" : String(item.remind_before_minutes));
    form.set("notifications_enabled", String(on));
    start(async () => {
      const result = await saveScheduleItem(form);
      setMessage(result.error ? t[result.error] : t.saved);
      if (!result.error) router.refresh();
    });
  }
  return (
    <main id="main" className={`study-main ${styles.page}`}>
      <div className={`${styles.head} ${styles.headLong}`}>
        <div className={styles.headText}>
          <h1 className={styles.title}>{t.title}</h1>
          <p className={styles.sub}>{t.subtitle}</p>
        </div>
        <div className={styles.actions}>
          <button type="button" className="lq-b lq-p" onClick={() => { setEditing(null); setFormOpen(true); }}>{t.add}</button>
        </div>
      </div>
      {message && (
        <Notice>
          <span>{message}</span>
          <Button variant="ghost" aria-label={t.dismiss} onClick={() => setMessage("")}>×</Button>
        </Notice>
      )}
      {visibleItems.length === 0 ? (
        <div className={`${styles.card} ${styles.empty}`}><p>{t.empty}</p></div>
      ) : (
        <ul className={styles.grid}>
          {visibleItems.map((item) => (
            <li key={item.id} className={`${styles.card} ${styles.lesson}`}>
              <div className={styles.lessonHead}>
                <span>{t.days[item.weekday]} · {t[item.kind]}</span>
                <button type="button" role="switch" className={styles.switch} aria-checked={item.notifications_enabled} aria-label={`${t.reminder}: ${isolate(item.title)}`}
                  disabled={pending || !item.local_time} onClick={() => setReminder(item, !item.notifications_enabled)}><span><i /></span></button>
              </div>
              <p className={styles.lessonTime} data-none={!item.local_time || undefined}>{item.local_time ? <bdi>{clock(item.local_time, locale)}</bdi> : t.noTime}</p>
              <h2 className={styles.lessonName}>
                <i className={styles.dot} style={{ background: subjectOf(item.subject_id)?.color || "var(--fx-muted)" }} aria-hidden="true" /><bdi>{item.title}</bdi>
              </h2>
              <p className={styles.meta}><span>
                {subjectOf(item.subject_id) && <><bdi>{subjectOf(item.subject_id)?.name}</bdi> · </>}
                {item.remind_before_minutes === null ? t.noReminder : `${t.reminder}: ${before(item.remind_before_minutes)}`}
              </span></p>
              <div className={styles.lessonFoot}>
                <button type="button" className="lq-b lq-s" disabled={pending} aria-label={`${t.edit}: ${isolate(item.title)}`} onClick={() => { setEditing(item); setFormOpen(true); }}>{t.change}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <section className={styles.card} aria-label={locale === "ar" ? "إشعارات المواعيد" : "Schedule notifications"}>
        <PushNotifications locale={locale} />
      </section>
      {formOpen && (
        <Dialog title={editing ? t.edit : t.add} closeLabel={t.cancel} onClose={closeForm}>
          <ScheduleForm key={editing?.id || "new"} item={editing} subjects={subjects} zone={zone} locale={locale} onCancel={closeForm}
            onDone={() => { setMessage(t.saved); closeForm(); router.refresh(); }} onDelete={() => { setDeleting(editing); closeForm(); }} />
        </Dialog>
      )}
      {deleting && (
        <Dialog title={t.removeTitle} closeLabel={t.cancel} busy={pending} onClose={() => setDeleting(null)}>
          <p className={styles.warning}>{t.confirmDelete}</p>
          <div className={styles.formActions}>
            <button type="button" className="lq-b lq-p" disabled={pending} onClick={() => remove(deleting)}>{pending ? t.saving : t.remove}</button>
            <button type="button" className="lq-b" disabled={pending} onClick={() => setDeleting(null)}>{t.cancel}</button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
