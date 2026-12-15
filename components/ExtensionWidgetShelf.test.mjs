import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
  jsx: { runtime: "automatic" },
  tsconfigPaths: true,
});
const React = await jiti.import("react");
const { renderToStaticMarkup } = await jiti.import("react-dom/server");
const { ExtensionWidgetShelf, splitWidgetHeading } = await jiti.import("./ExtensionWidgetShelf.tsx");
const { I18nProvider } = await jiti.import("@/hooks/useI18n");
const { WIDGET_SHELF_MAX_LINES, WIDGET_SPINNER_FRAMES } = await jiti.import(
  "@/lib/extension-widget-display.ts",
);

function renderShelf(widgets) {
  return renderToStaticMarkup(
    React.createElement(I18nProvider, null, React.createElement(ExtensionWidgetShelf, { widgets })),
  );
}

test("draws the widget's lines, not a chip that has to be opened", () => {
  const html = renderShelf([
    { key: "rpiv-todos", placement: "aboveEditor", lines: ["任务列表  已完成 0/2", "○ first step", "○ second step"] },
  ]);

  assert.match(html, /任务列表/);
  assert.match(html, /已完成 0\/2/);
  assert.match(html, /first step/);
  assert.match(html, /second step/);
  assert.match(html, /aria-expanded="true"/);
});

test("moves the extension's trailing progress into the header's right slot", () => {
  assert.deepEqual(
    splitWidgetHeading("\u001b[1m任务列表\u001b[22m   \u001b[2m已完成 1/4\u001b[22m"),
    { title: "任务列表", progress: "已完成 1/4" },
  );
  assert.deepEqual(splitWidgetHeading("Todos (0/2)"), { title: "Todos", progress: "0/2" });
  assert.deepEqual(splitWidgetHeading("● Todos (1/3)"), { title: "Todos", progress: "1/3" });
});

test("spins the in-progress ring on first paint", () => {
  const html = renderShelf([
    { key: "rpiv-todos", placement: "aboveEditor", lines: ["任务列表  已完成 1/2", "◐ reading the entry points"] },
  ]);

  assert.match(html, new RegExp(`${WIDGET_SPINNER_FRAMES[0]} reading the entry points`));
});

test("caps a long widget and says how many lines it hid", () => {
  const lines = Array.from({ length: WIDGET_SHELF_MAX_LINES + 2 }, (_, index) => `line-${index + 1}`);
  const html = renderShelf([{ key: "long", placement: "aboveEditor", lines }]);

  assert.match(html, new RegExp(`line-${WIDGET_SHELF_MAX_LINES}`));
  assert.doesNotMatch(html, new RegExp(`line-${WIDGET_SHELF_MAX_LINES + 1}`));
});

test("keeps every todo row and lets the card body scroll", () => {
  const lines = ["Todos (0/20)", ...Array.from({ length: 20 }, (_, index) => `○ task-${index + 1}`)];
  const html = renderShelf([{ key: "rpiv-todos", placement: "aboveEditor", lines }]);

  assert.match(html, /task-1/);
  assert.match(html, /task-20/);
  assert.doesNotMatch(html, /extension-widget-card-more/);
});

test("renders nothing when no widget asked for the space", () => {
  assert.equal(renderShelf([]), "");
});
