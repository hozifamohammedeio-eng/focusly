"use client";
import { useRef, useState, useTransition } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { mutate, type MutationResult } from "./actions";
import { localParts, type Subject, type Task, type Block } from "./logic";
import type { PlanningCopy } from "@/features/i18n/phase3";
import { useCopy } from "@/features/i18n/use-copy";
import { subjectLabel } from "@/features/i18n/phase2";
import { isolate } from "@/lib/format/bidi";
import { useLocale } from "@/features/i18n/locale-provider";
import styles from "./planning.module.css";
export type EditorState =
  | { entity: "subjects"; row?: Subject }
  | { entity: "tasks"; row?: Task; day?: string }
  | { entity: "study_blocks"; row?: Block; day?: string };
export function Editor({
  editor,
  subjects,
  t,
  zone,
  today,
  save = mutate,
  onClose,
  onSaved,
  onDelete,
}: {
  editor: EditorState;
  subjects: Subject[];
  t: PlanningCopy;
  zone: string;
  today: string;
  save?: typeof mutate;
  onClose: () => void;
  onSaved: (message: string) => void;
  onDelete: () => void;
}) {
  const p2 = useCopy();
  const { locale } = useLocale();
  const [waitingConnection, setWaitingConnection] = useState(false);
  const saveBusy = useRef(false);
  const form = useRef<HTMLFormElement>(null),
    [pending, startTransition] = useTransition(),
    [error, setError] = useState<MutationResult["error"]>();
  const task = editor.entity === "tasks" ? editor.row : undefined,
    block = editor.entity === "study_blocks" ? editor.row : undefined,
    subject = editor.entity === "subjects" ? editor.row : undefined;
  const initialDuration = block
    ? (Date.parse(block.ends_at) - Date.parse(block.starts_at)) / 60000
    : 45;
  const [preset, setPreset] = useState(
    [25, 45, 60, 90].includes(initialDuration)
      ? String(initialDuration)
      : "custom",
  );
  const [subjectId, setSubjectId] = useState(
    task?.subject_id || block?.subject_id || "",
  );
  const [taskPriority, setTaskPriority] = useState(task?.priority || "medium");
  const blockZone = block?.time_zone || zone;
  const initial = block
    ? localParts(block.starts_at, blockZone)
    : task?.due_at
      ? { day: task.task_date, time: localParts(task.due_at, zone).time }
      : {
          day:
            task?.task_date ||
            (editor.entity === "tasks"
              ? editor.day || today
              : editor.entity === "study_blocks"
                ? editor.day || today
                : ""),
          time:
            editor.entity === "study_blocks"
              ? "16:00"
              : "",
        };
  const label =
    editor.entity === "subjects"
      ? subject
        ? t.edit
        : t.addSubject
      : editor.entity === "tasks"
        ? task
          ? t.edit
          : t.newTask
        : block
          ? t.editSession
          : t.newSession;
  function submit(allow = false) {
    if (saveBusy.current) return;
    if (!navigator.onLine) { setWaitingConnection(true); return; }
    if (!form.current?.reportValidity()) return;
    setWaitingConnection(false); saveBusy.current = true;
    const values = new FormData(form.current);
    values.set("entity", editor.entity);
    values.set("action", "save");
    if (editor.row) values.set("id", editor.row.id);
    if (allow) values.set("allow_overlap", "true");
    startTransition(async () => {
      try {
        const result = await save(values);
        if (result.error) {
          setError(result.error);
          return;
        }
        onSaved(t.saved);
        onClose();
      } catch {
        setError("saveError");
      } finally { saveBusy.current = false; }
    });
  }
  const selectable = subjects.filter(
    (s) => !s.archived_at || s.id === subjectId,
  );
  return (
    <Dialog title={label} closeLabel={t.close} busy={pending} onClose={onClose}>
      <form
        ref={form}
        className={styles.form}
        onChange={() => setError(undefined)}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {editor.entity === "subjects" ? (
          <>
            <Field
              label={t.name}
              name="name"
              required
              maxLength={80}
              defaultValue={subject?.name || ""}
              hint={t.limitName}
            />
            <Field
              label={t.color}
              name="color"
              type="color"
              defaultValue={subject?.color || "#ee9627"}
              required
            />
          </>
        ) : (
          <>
            {editor.entity === "tasks" && (
              <>
                <Field
                  label={t.title}
                  name="title"
                  required
                  maxLength={200}
                  defaultValue={task?.title || ""}
                />
                <label>
                  {t.notes} ({t.optional})
                  <textarea
                    className="field"
                    rows={2}
                    name="notes"
                    maxLength={5000}
                    defaultValue={task?.notes || ""}
                  />
                </label>
              </>
            )}
            <label>
              {t.subject}
              <select
                className="field"
                name="subject_id"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                required={editor.entity === "study_blocks"}
              >
                <option value="">{t.noSubject}</option>
                {selectable.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.archived_at ? `${isolate(subjectLabel(p2, s.name))} (${t.archived})` : subjectLabel(p2, s.name)}
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.pair}>
              <Field
                label={
                  editor.entity === "tasks"
                    ? t.date
                    : block?.repeat_weekly
                      ? t.seriesDate
                      : t.sessionDay
                }
                name="date"
                type="date"
                required={
                  editor.entity ===
                    "study_blocks" ||
                  editor.entity ===
                    "tasks"
                }
                defaultValue={
                  initial.day
                }
              />
              <Field
                label={editor.entity === "tasks" ? t.time : t.start}
                name="time"
                type="time"
                required={editor.entity === "study_blocks"}
                defaultValue={initial.time}
              />
            </div>
            {editor.entity === "tasks" ? (
              <>
                <p className={styles.note}>{t.dateOnly}</p>
                <div className={styles.choice}>
                  <span data-label="" id="task-priority">{t.priority}</span>
                  <input type="hidden" name="priority" value={taskPriority} />
                  <div className="lq-seg" data-seg="" role="group" aria-labelledby="task-priority">
                    <span className="lq-lens" data-lens="" aria-hidden="true" />
                    {(["low", "medium", "high"] as const).map((p) => (
                      <button key={p} type="button" data-on={taskPriority === p ? "1" : "0"} aria-pressed={taskPriority === p} onClick={() => setTaskPriority(p)}>{t[p]}</button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <input
                  type="hidden"
                  name="title"
                  value={
                    subjects.find((s) => s.id === subjectId)?.name || t.session
                  }
                />
                <div className={styles.pair}>
                  <label>
                    {t.duration}
                    <select
                      className="field"
                      value={preset}
                      onChange={(e) => setPreset(e.target.value)}
                    >
                      {[25, 45, 60, 90].map((n) => (
                        <option key={n} value={n}>
                          {n} {t.minutes}
                        </option>
                      ))}
                      <option value="custom">{t.custom}</option>
                    </select>
                  </label>
                  <label>
                    {t.repeat}
                    <select
                      className="field"
                      name="repeat"
                      defaultValue={block?.repeat_weekly ? "weekly" : "never"}
                    >
                      <option value="never">{t.never}</option>
                      <option value="weekly">{t.weekly}</option>
                    </select>
                  </label>
                </div>
                {preset === "custom" ? (
                  <Field
                    label={`${t.duration} (${t.minutes})`}
                    name="duration"
                    type="number"
                    min={5}
                    max={720}
                    step={1}
                    required
                    defaultValue={initialDuration}
                  />
                ) : (
                  <input name="duration" type="hidden" value={preset} />
                )}
                <Field
                  label={t.zone}
                  name="zone"
                  value={blockZone}
                  readOnly
                  dir="ltr"
                />
                <p className={styles.note}>{t.repeatHelp}</p>
              </>
            )}
          </>
        )}
        {error && (
          <div role="alert" className="form-error">
            {t[error]}
          </div>
        )}
        {waitingConnection && <p role="status">{locale === "ar" ? "بانتظار الاتصال. مدخلاتك موجودة؛ ارجع واضغط حفظ." : "Waiting for connection. Your inputs remain here; reconnect and press Save."}</p>}
        <div className={styles.formActions}>
          {error === "overlap" ? (
            <button type="button" className="lq-b lq-p" disabled={pending} onClick={() => submit(true)}>{pending ? t.saving : t.proceed}</button>
          ) : (
            <button type="submit" className="lq-b lq-p" disabled={pending}>{pending ? t.saving : t.save}</button>
          )}
          <button type="button" className="lq-b" disabled={pending} onClick={onClose}>{t.cancel}</button>
          {editor.row && <button type="button" className={`lq-b ${styles.remove}`} disabled={pending} onClick={onDelete}>{t.remove}</button>}
        </div>
      </form>
    </Dialog>
  );
}
export function DeleteDialog({
  entity,
  id,
  weekly,
  t,
  save = mutate,
  onClose,
  onSaved,
}: {
  entity: EditorState["entity"];
  id: string;
  weekly: boolean;
  t: PlanningCopy;
  save?: typeof mutate;
  onClose: () => void;
  onSaved: (s: string) => void;
}) {
  const [pending, start] = useTransition(),
    [error, setError] = useState<MutationResult["error"]>();
  return (
    <Dialog
      title={
        entity === "subjects"
          ? t.deleteSubject
          : entity === "tasks"
            ? t.deleteTask
            : t.deleteSession
      }
      closeLabel={t.close}
      onClose={onClose}
      busy={pending}
    >
      <p className={styles.warning}>
        {entity === "subjects"
          ? t.subjectSafety
          : weekly
            ? t.deleteSeries
            : t.irreversible}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {t[error]}
        </p>
      )}
      <div className={styles.formActions}>
        <button
          type="button"
          className="lq-b lq-p"
          disabled={pending}
          onClick={() =>
            start(async () => {
              try {
                const f = new FormData();
                f.set("entity", entity);
                f.set("action", "delete");
                f.set("id", id);
                const r = await save(f);
                if (r.error) {
                  setError(r.error);
                  return;
                }
                onSaved(r.success === "archived" ? t.archivedToast : t.deleted);
                onClose();
              } catch {
                setError("saveError");
              }
            })
          }
        >
          {pending ? t.saving : t.remove}
        </button>
        <button type="button" className="lq-b" disabled={pending} onClick={onClose}>{t.cancel}</button>
      </div>
    </Dialog>
  );
}
