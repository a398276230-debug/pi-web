import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { tsconfigPaths: true });
const {
  readRpivTodoState,
  rpivTodoStateFromToolResult,
  rpivTodoWidget,
  withRpivTodoWidget,
} = await jiti.import("./rpiv-todo-compat.ts");

const state = {
  nextId: 4,
  tasks: [
    { id: 1, subject: "first", status: "completed" },
    { id: 2, subject: "second", status: "in_progress", activeForm: "doing second" },
    { id: 3, subject: "third", status: "pending" },
  ],
};

test("reads the newest rpiv-todo custom snapshot from a session branch", () => {
  assert.deepEqual(readRpivTodoState([
    { type: "custom", customType: "rpiv-todo-state", data: state },
  ]), state);
});

test("falls back to todo tool results when no custom snapshot exists", () => {
  assert.deepEqual(readRpivTodoState([
    { type: "message", message: { role: "toolResult", toolName: "todo", details: state } },
  ]), state);
  assert.deepEqual(rpivTodoStateFromToolResult({ details: state }), state);
});

test("renders the same rpiv-todos widget key with counts and status glyphs", () => {
  assert.deepEqual(rpivTodoWidget(state), {
    key: "rpiv-todos",
    placement: "aboveEditor",
    lines: ["● Todos (1/3)", "✓ first", "◐ doing second", "○ third"],
  });
});

test("keeps the extension's real widget when it rendered", () => {
  const real = { key: "rpiv-todos", placement: "aboveEditor", lines: ["from extension"] };
  assert.deepEqual(withRpivTodoWidget([real], state), [real]);
});

test("adds the fallback only while visible tasks remain", () => {
  assert.deepEqual(withRpivTodoWidget([], state), [rpivTodoWidget(state)]);
  assert.deepEqual(withRpivTodoWidget([], { nextId: 2, tasks: [{ id: 1, subject: "gone", status: "deleted" }] }), []);
});
