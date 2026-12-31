import { assert, it } from "@effect/vitest";
import { ProjectId } from "@t3tools/contracts/baseSchemas";
import { FactoryNoteId, FactoryRunId, type FactorySnapshot } from "@t3tools/contracts/factory";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";

import { formatFactoryBriefing } from "./factoryBriefing.ts";

const projectId = ProjectId.make("project-1");

const empty: FactorySnapshot = {
  projectId,
  roles: [],
  notes: [],
  runs: [],
};

it("omits a briefing when the project has no factory record", () => {
  assert.strictEqual(formatFactoryBriefing(empty), null);
});

it("includes accepted notes, role bindings, and the active run", () => {
  const briefing = formatFactoryBriefing({
    projectId,
    roles: [
      {
        role: "review",
        providerInstanceId: ProviderInstanceId.make("claude"),
        model: "opus",
        updatedAt: "2026-12-31T00:00:00.000Z",
      },
    ],
    notes: [
      {
        id: FactoryNoteId.make("note-1"),
        projectId,
        runId: null,
        kind: "decision",
        status: "accepted",
        title: "Keep project memory on the server",
        body: "Threads read it at the start of each turn.",
        source: "user",
        createdAt: "2026-12-31T00:00:00.000Z",
        updatedAt: "2026-12-31T00:00:00.000Z",
      },
      {
        id: FactoryNoteId.make("note-2"),
        projectId,
        runId: null,
        kind: "decision",
        status: "proposed",
        title: "Unconfirmed idea",
        body: "Do not treat this as decided.",
        source: "agent",
        createdAt: "2026-12-31T00:00:00.000Z",
        updatedAt: "2026-12-31T00:00:00.000Z",
      },
    ],
    runs: [
      {
        id: FactoryRunId.make("run-1"),
        projectId,
        threadId: null,
        title: "First factory loop",
        brief: "Prove memory survives a new thread.",
        status: "running",
        outcome: null,
        checkpoints: [{ at: "2026-12-31T00:01:00.000Z", summary: "Saved the first decision." }],
        createdAt: "2026-12-31T00:00:00.000Z",
        updatedAt: "2026-12-31T00:01:00.000Z",
        closedAt: null,
      },
    ],
  });

  assert.ok(briefing?.includes("review: claude / opus"));
  assert.ok(briefing?.includes("Keep project memory on the server"));
  assert.ok(briefing?.includes("Unconfirmed idea"));
  assert.ok(briefing?.includes("First factory loop (running)"));
  assert.ok(briefing?.includes("Saved the first decision."));
});
