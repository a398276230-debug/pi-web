import type { ExtensionWidgetItem } from "@/lib/types";

// How the web client draws an extension widget's own lines. pi's TUI is the
// reference: it paints the lines above or below the editor, always visible, and
// its loader spins wherever work is running. The web has to keep both halves —
// placement and motion — since the extension only ever hands over text.

/**
 * The frames pi's TUI loader spins with
 * (`@earendil-works/pi-tui`, `dist/components/loader.js`). Same glyphs, so an
 * extension's widget reads the same in the terminal and in the browser.
 */
export const WIDGET_SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"] as const;

/** The TUI's frame interval (`DEFAULT_INTERVAL_MS`), so the web spins at its pace. */
export const WIDGET_SPINNER_INTERVAL_MS = 80;

/**
 * The glyphs an extension draws for "this row is running right now".
 *
 * `rpiv-todo` renders its `in_progress` row with `◐` (`view/format.ts`,
 * `STATUS_GLYPH.in_progress`); the quarter-filled siblings are the same ring at
 * other angles, which other task-list extensions use. Only these glyphs turn:
 * anything else in a widget's lines is the extension's text and stays verbatim.
 */
export const WIDGET_IN_PROGRESS_GLYPHS = ["◐", "◓", "◑", "◒"] as const;

// Two regexes on purpose: `test` on a /g/ pattern carries `lastIndex` between
// calls and would skip a line that does carry the glyph.
const IN_PROGRESS_GLYPH_TEST_RE = /[◐◓◑◒]/;
const SPINNER_FRAME_RE = /[◐◓◑◒]/g;

/** True when at least one line carries an in-progress glyph, i.e. something is spinning. */
export function hasInProgressGlyph(lines: readonly string[]): boolean {
  return lines.some((line) => IN_PROGRESS_GLYPH_TEST_RE.test(line));
}

/**
 * Swap every in-progress glyph for the frame at `frame`.
 *
 * The extension chose the row's text and its place; only the ring itself is
 * replaced, so a line keeps its label, its ANSI color and its indentation.
 */
export function spinWidgetLines(lines: readonly string[], frame: number): string[] {
  if (!hasInProgressGlyph(lines)) return [...lines];
  const glyph = WIDGET_SPINNER_FRAMES[((frame % WIDGET_SPINNER_FRAMES.length) + WIDGET_SPINNER_FRAMES.length) % WIDGET_SPINNER_FRAMES.length];
  return lines.map((line) => line.replace(SPINNER_FRAME_RE, glyph));
}

/** A widget's lines split by the side of the editor the extension asked for. */
export interface SplitWidgets {
  /** Drawn above the composer, where the TUI draws them. */
  above: ExtensionWidgetItem[];
  /** Drawn below the composer, in the status shelf. */
  below: ExtensionWidgetItem[];
}

/**
 * Split widgets by `placement`. pi's TUI honours the field; Pi Web used to drop
 * it and show every widget under the composer, which put a task list on the
 * wrong side of the box the user types in.
 */
export function splitWidgetsByPlacement(widgets: readonly ExtensionWidgetItem[]): SplitWidgets {
  const above: ExtensionWidgetItem[] = [];
  const below: ExtensionWidgetItem[] = [];
  for (const widget of widgets) {
    if (widget.placement === "aboveEditor") above.push(widget);
    else below.push(widget);
  }
  return { above, below };
}

/** Lines a shelf card may show before it collapses the rest into a count. */
export const WIDGET_SHELF_MAX_LINES = 12;

/** The lines a shelf card shows, and how many it hid. */
export function visibleWidgetLines(
  lines: readonly string[],
  max: number = WIDGET_SHELF_MAX_LINES,
): { lines: string[]; hidden: number } {
  if (lines.length <= max) return { lines: [...lines], hidden: 0 };
  return { lines: lines.slice(0, max), hidden: lines.length - max };
}
