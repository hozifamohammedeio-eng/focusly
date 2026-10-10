import { resolveDay, type AgentCall } from "./registry";

export function needsPlanReview(call: AgentCall) {
  return call.tool === "create_block" || call.tool === "move_block" ||
    call.tool === "update_task" && (call.args.day !== undefined || call.args.time !== undefined);
}
/** Freeze relative proposal dates before review, so midnight cannot move the approved target. */
export function freezePlanDates(calls: AgentCall[], today: string): AgentCall[] {
  return calls.map(call => ({ ...call, args: { ...call.args,
    ...(call.args.day ? { day: resolveDay(call.args.day, today) ?? call.args.day } : {}),
    ...(call.args.fromDay ? { fromDay: resolveDay(call.args.fromDay, today) ?? call.args.fromDay } : {}) } }));
}
