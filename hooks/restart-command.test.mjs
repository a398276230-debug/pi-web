import assert from "node:assert/strict";
import test from "node:test";
import { renderSession, sessionRead } from "./__fixtures__/agent-session-harness.mjs";

test("/restart sends restart and reloads session state, tools, commands, and models", async (t) => {
  const session = await renderSession(t, {
    server: {
      read: (sid) => sessionRead(sid, { context: { model: { provider: "test", modelId: "restarted" } } }),
      commands: {
        restart: () => ({ sessionId: "s1", restarted: true }),
        get_tools: () => [{ name: "todo" }],
        get_commands: () => ({ commands: [{ name: "todo", source: "extension" }] }),
      },
      models: { models: { test: [{ id: "restarted" }] }, modelList: [{ provider: "test", id: "restarted" }] },
    },
  });

  const result = await session.hook.result.handleBuiltinSlashCommand("/restart");
  await session.step();

  assert.deepEqual(result, { handled: true, message: "Restarted agent process" });
  assert.deepEqual(session.commands().filter((command) => command.type === "restart"), [
    { sid: "s1", type: "restart" },
  ]);
  assert.deepEqual(session.notices(), [{ type: "success", message: "Restarted agent process" }]);
  assert.ok(session.requests.some((request) => request.url.startsWith("/api/sessions/s1/state")));
  assert.ok(session.commands().some((command) => command.type === "get_tools"));
  assert.ok(session.commands().some((command) => command.type === "get_commands"));
  assert.ok(session.requests.some((request) => request.url.startsWith("/api/models")));
});

test("/restart reports a server refusal without refreshing resources", async (t) => {
  const session = await renderSession(t, {
    server: { commands: { restart: () => new Response(JSON.stringify({ error: "Cannot restart while the session is busy" }), { status: 409 }) } },
  });

  const result = await session.hook.result.handleBuiltinSlashCommand("/restart");
  await session.step();

  assert.deepEqual(result, { handled: true, error: "Cannot restart while the session is busy" });
  assert.deepEqual(session.notices(), [{ type: "error", message: "Cannot restart while the session is busy" }]);
});
