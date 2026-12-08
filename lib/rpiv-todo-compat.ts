import type { ExtensionWidgetItem } from "@/lib/types";

/**
 * rpiv-todo keeps one process-wide "active render session". That matches a Pi
 * TUI, but Pi Web hosts several independent sessions in one process: the first
 * UI-bearing session (often a subagent) claims the pointer and every other
 * session is mistaken for a child, so its todo tool works without an overlay.
 *
 * Read the extension's persisted per-session state instead and project the same
 * `rpiv-todos` widget above the composer. This is a display compatibility layer:
 * the extension still owns the tasks and its own widget wins when it renders.
 */
export const RPIV_TODO_WIDGET_KEY = "rpiv-todos";
const RPIV_TODO_STATE_TYPE = "rpiv-todo-state";

export interface RpivTodoTask {
  id: number;
  subject: string;
  status: string;
  activeForm?: string;
}

export interface RpivTodoState {
  tasks: RpivTodoTask[];
  nextId: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isRpivTodoState(value: unknown): value is RpivTodoState {
  return isRecord(value)
    && typeof value.nextId === "number"
    && Array.isArray(value.tasks)
    && value.tasks.every((task) => isRecord(task)
      && typeof task.id === "number"
      && typeof task.subject === "string"
      && typeof task.status === "string");
}

/** Newest state on the current branch, preferring the extension's custom snapshot. */
export function readRpivTodoState(entries: Iterable<unknown>): RpivTodoState | null {
  let fromEntries: RpivTodoState | null = null;
  let fromToolResults: RpivTodoState | null = null;
  for (const entry of entries) {
    if (!isRecord(entry)) continue;
    if (entry.type === "custom" && entry.customType === RPIV_TODO_STATE_TYPE && isRpivTodoState(entry.data)) {
      fromEntries = entry.data;
      continue;
    }
    if (entry.type !== "message" || !isRecord(entry.message)) continue;
    const message = entry.message;
    if (message.role !== "toolResult" || message.toolName !== "todo" || !isRpivTodoState(message.details)) continue;
    fromToolResults = message.details;
  }
  return fromEntries ?? fromToolResults;
}

/** Tool results carry the same state snapshot as the custom entry. */
export function rpivTodoStateFromToolResult(result: unknown): RpivTodoState | null {
  if (!isRecord(result) || !isRpivTodoState(result.details)) return null;
  return result.details;
}

const STATUS_GLYPH: Record<string, string> = {
  pending: "○",
  in_progress: "◐",
  completed: "✓",
};

export function rpivTodoWidget(state: RpivTodoState): ExtensionWidgetItem | null {
  const tasks = state.tasks.filter((task) => task.status !== "deleted");
  if (tasks.length === 0) return null;
  const completed = tasks.filter((task) => task.status === "completed").length;
  const active = tasks.some((task) => task.status === "in_progress");
  return {
    key: RPIV_TODO_WIDGET_KEY,
    placement: "aboveEditor",
    lines: [
      `${active ? "●" : "○"} Todos (${completed}/${tasks.length})`,
      ...tasks.map((task) => {
        const label = task.status === "in_progress" && task.activeForm?.trim()
          ? task.activeForm.trim()
          : task.subject;
        return `${STATUS_GLYPH[task.status] ?? "○"} ${label}`;
      }),
    ],
  };
}

/** Keep the extension's real widget when present; otherwise supply the fallback. */
export function withRpivTodoWidget(
  widgets: readonly ExtensionWidgetItem[],
  state: RpivTodoState | null,
): ExtensionWidgetItem[] {
  if (widgets.some((widget) => widget.key === RPIV_TODO_WIDGET_KEY)) return [...widgets];
  const fallback = state ? rpivTodoWidget(state) : null;
  return fallback ? [...widgets, fallback] : [...widgets];
}
