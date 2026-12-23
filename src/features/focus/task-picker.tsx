import { focusTaskChoices } from "./task-choices";
import { textDirection } from "@/lib/format/bidi";
import type { Task } from "@/features/planning/logic";

type Props = {
  tasks: readonly Task[]; today: string; zone: string; locale: "ar" | "en";
  value: string; onChange: (id: string) => void;
  /** Subject filter of the form; a task that must stay visible is shown regardless. */
  subject?: string; keepIds?: readonly (string | null | undefined)[];
  labels: { linked: string; noTask: string; hint: string; empty: string };
  /** Shows the options as an always-open list (QA preview only), so a screenshot can show them. */ listSize?: number | undefined;
  labelClassName?: string | undefined; hintClassName?: string | undefined; disabled?: boolean | undefined;
};

/** The "Linked task" control of a Focus session: today's open tasks plus "No task". Shared by the timer and the /qa preview. */
export function FocusTaskPicker({ tasks, today, zone, value, onChange, subject, keepIds = [], labels, listSize, labelClassName, hintClassName, disabled }: Props) {
  const keep = [value, ...keepIds];
  const choices = focusTaskChoices(tasks, today, zone, keep).filter(task => !subject || task.subject_id === subject || keep.includes(task.id));
  const hasToday = choices.some(task => task.task_date === today && task.status !== "completed");
  const chosen = choices.find(task => task.id === value)?.title;
  return (
    <label className={labelClassName}>
      <span>{labels.linked}</span>
      <select className="field" dir={chosen ? textDirection(chosen) : undefined} value={value} disabled={disabled} {...(listSize ? { size: listSize } : {})} onChange={event => onChange(event.target.value)}>
        <option value="">{labels.noTask}</option>
        {choices.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
      </select>
      <small className={hintClassName}>{hasToday ? labels.hint : labels.empty}</small>
    </label>
  );
}
