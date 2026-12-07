import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { tsconfigPaths: true });
const {
  hasInProgressGlyph,
  spinWidgetLines,
  splitWidgetsByPlacement,
  visibleWidgetLines,
  WIDGET_SHELF_MAX_LINES,
  WIDGET_SPINNER_FRAMES,
} = await jiti.import("./extension-widget-display.ts");

function widget(key, placement, lines) {
  return { key, placement, lines };
}

test("splits widgets by the placement the extension asked for", () => {
  const { above, below } = splitWidgetsByPlacement([
    widget("todos", "aboveEditor", ["Todos (0/3)"]),
    widget("statusish", "belowEditor", ["ready"]),
    widget("plan", "aboveEditor", ["step 1"]),
  ]);

  assert.deepEqual(above.map((entry) => entry.key), ["todos", "plan"]);
  assert.deepEqual(below.map((entry) => entry.key), ["statusish"]);
});

test("keeps the extension's order inside each side", () => {
  const widgets = [
    widget("a", "belowEditor", []),
    widget("b", "aboveEditor", []),
    widget("c", "aboveEditor", []),
  ];

  const { above, below } = splitWidgetsByPlacement(widgets);

  assert.deepEqual(above.map((entry) => entry.key), ["b", "c"]);
  assert.deepEqual(below.map((entry) => entry.key), ["a"]);
});

test("spins only the in-progress ring and leaves the rest of the line alone", () => {
  const lines = ["Todos (1/3)", "◐ reading the entry points", "○ write the summary"];

  const first = spinWidgetLines(lines, 0);
  const next = spinWidgetLines(lines, 1);

  assert.equal(first[0], "Todos (1/3)");
  assert.equal(first[2], "○ write the summary");
  assert.equal(first[1], `${WIDGET_SPINNER_FRAMES[0]} reading the entry points`);
  assert.equal(next[1], `${WIDGET_SPINNER_FRAMES[1]} reading the entry points`);
  assert.notEqual(first[1], next[1]);
});

test("spins every ring on a line, so two running tasks both turn", () => {
  const [line] = spinWidgetLines(["◐ one ◐ two"], 2);

  assert.equal(line, `${WIDGET_SPINNER_FRAMES[2]} one ${WIDGET_SPINNER_FRAMES[2]} two`);
});

test("wraps the frame index in both directions", () => {
  const frameCount = WIDGET_SPINNER_FRAMES.length;

  assert.equal(
    spinWidgetLines(["◐ x"], frameCount)[0],
    `${WIDGET_SPINNER_FRAMES[0]} x`,
  );
  assert.equal(
    spinWidgetLines(["◐ x"], -1)[0],
    `${WIDGET_SPINNER_FRAMES[frameCount - 1]} x`,
  );
});

test("leaves lines without a ring untouched, and reports nothing to animate", () => {
  const lines = ["Todos (3/3)", "✓ done", "○ pending"];

  assert.equal(hasInProgressGlyph(lines), false);
  assert.deepEqual(spinWidgetLines(lines, 4), lines);
});

test("reports motion for any line carrying the ring, ansi and all", () => {
  assert.equal(hasInProgressGlyph(["\u001b[33m◐ working\u001b[39m"]), true);
  assert.equal(hasInProgressGlyph(["Todos (2/3)"]), false);
});

test("caps a long widget and counts what it hid", () => {
  const lines = Array.from({ length: WIDGET_SHELF_MAX_LINES + 3 }, (_, index) => `line-${index + 1}`);

  const { lines: shown, hidden } = visibleWidgetLines(lines);

  assert.equal(shown.length, WIDGET_SHELF_MAX_LINES);
  assert.equal(shown.at(-1), `line-${WIDGET_SHELF_MAX_LINES}`);
  assert.equal(hidden, 3);
});

test("shows a widget at or below the cap in full", () => {
  const lines = Array.from({ length: WIDGET_SHELF_MAX_LINES }, (_, index) => `line-${index + 1}`);

  assert.deepEqual(visibleWidgetLines(lines), { lines, hidden: 0 });
});
