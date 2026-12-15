"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { AnsiText } from "@/components/AnsiText";
import { useI18n } from "@/hooks/useI18n";
import { stripAnsi } from "@/lib/ansi";
import {
  hasInProgressGlyph,
  spinWidgetLines,
  visibleWidgetLines,
  WIDGET_SPINNER_INTERVAL_MS,
} from "@/lib/extension-widget-display";
import type { ExtensionWidgetItem } from "@/lib/types";

/**
 * The extension widgets that asked for `aboveEditor`, drawn where the pi TUI
 * draws them: directly over the composer, as their own lines.
 *
 * `ExtensionWidgets` (the status shelf under the composer) shows a widget as a
 * key chip that expands on click, which is the right shape for a one-line
 * status but the wrong one for a widget whose whole point is being read while
 * you type — a task list, a plan's steps. So the lines are the card here, and
 * the header collapses them if you want them gone.
 *
 * A widget line may carry the in-progress ring (`◐`, what rpiv-todo draws for the
 * task it is working on). The TUI repaints that ring while work runs; the web has
 * no repaint loop of its own, so the card drives one and spins it in place.
 */
/**
 * A todo widget's first line is its heading, often `任务列表  已完成 1/4`.
 * Pull the trailing progress into the card's right slot; keep the extension's
 * wording, rather than teaching the web client a new task schema.
 */
export function splitWidgetHeading(line: string): { title: string; progress: string | null } {
  const plain = stripAnsi(line).trim();
  const counted = plain.match(/^(.*?)\s*\((\d+\s*\/\s*\d+)\)\s*$/);
  if (counted) {
    return {
      title: counted[1].replace(/^[●○◐◓◑◒]\s*/, "").trim(),
      progress: counted[2].replace(/\s/g, ""),
    };
  }
  const match = plain.match(/^(.*?)\s{2,}((?:已完成|完成|Completed?|Done)\s*\d+\s*\/\s*\d+)\s*$/i);
  if (!match) return { title: plain, progress: null };
  return { title: match[1].trim(), progress: match[2].trim() };
}

export function ExtensionWidgetShelf({
  widgets,
  style,
}: {
  widgets: ExtensionWidgetItem[];
  /** The composer's own horizontal padding, so both boxes end on the same edge. */
  style?: CSSProperties;
}) {
  const { t } = useI18n();
  const [collapsedKeys, setCollapsedKeys] = useState<ReadonlySet<string>>(() => new Set());

  const anyInProgress = useMemo(
    () => widgets.some((widget) => hasInProgressGlyph(widget.lines)),
    [widgets],
  );

  // The animation ticks on a timer. When motion is disabled (or no row is
  // running), the first frame is enough.
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!anyInProgress) {
      setFrame(0);
      return;
    }
    if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setFrame((current) => current + 1), WIDGET_SPINNER_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [anyInProgress]);

  if (widgets.length === 0) return null;

  // A key that came back after being collapsed starts expanded again: the
  // extension repainted it, so it has something new to say.
  const collapse = (key: string) => setCollapsedKeys((current) => new Set(current).add(key));
  const expand = (key: string) => setCollapsedKeys((current) => {
    const next = new Set(current);
    next.delete(key);
    return next;
  });

  return (
    <div className="extension-widget-shelf" style={style}>
      {widgets.map((widget) => {
        const collapsed = collapsedKeys.has(widget.key);
        const heading = splitWidgetHeading(widget.lines[0] ?? "");
        const hasHeading = widget.key === "rpiv-todos" && widget.lines.length > 0;
        const contentLines = hasHeading ? widget.lines.slice(1) : widget.lines;
        const { lines, hidden } = hasHeading
          ? { lines: contentLines, hidden: 0 }
          : visibleWidgetLines(contentLines);
        const drawn = spinWidgetLines(lines, frame);
        return (
          <section key={widget.key} className={`extension-widget-card${collapsed ? " is-collapsed" : ""}`}>
            <button
              type="button"
              className="extension-widget-card-head"
              aria-expanded={!collapsed}
              aria-label={`${heading.title || widget.key}, ${heading.progress ? `${heading.progress}, ` : ""}${collapsed ? t("i18n.expand") : t("i18n.collapse")}`}
              onClick={() => (collapsed ? expand(widget.key) : collapse(widget.key))}
            >
              <svg className="extension-widget-card-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false">
                <path d="M2.5 4h2l1 1.5h8M2.5 4v8.5h11V5.5M5 9h6" />
              </svg>
              <span className="extension-widget-card-title">{hasHeading ? heading.title : widget.key}</span>
              {heading.progress && hasHeading && (
                <span className="extension-widget-card-progress">{heading.progress}</span>
              )}
              <svg
                className="extension-widget-card-chevron"
                viewBox="0 0 8 6"
                width="8"
                height="6"
                data-collapsed={collapsed ? "true" : "false"}
                aria-hidden="true"
                focusable="false"
              >
                <path d="M0 1h8L4 6z" />
              </svg>
            </button>
            {!collapsed && (
              <pre className="extension-widget-card-body">
                <AnsiText text={drawn.join("\n")} />
                {hidden > 0 && (
                  <span className="extension-widget-card-more">
                    {t("chat.extensionWidgetLines", { count: hidden })}
                  </span>
                )}
              </pre>
            )}
          </section>
        );
      })}
    </div>
  );
}
