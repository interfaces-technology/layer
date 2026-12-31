import { assert, it } from "@effect/vitest";
import { ProjectId } from "@t3tools/contracts/baseSchemas";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";

import * as Factory from "./FactoryService.ts";
import * as Sqlite from "../persistence/Sqlite.ts";

const layer = Factory.layer.pipe(
  Layer.provideMerge(Layer.merge(Sqlite.layerMemory, NodeCrypto.layerSecureRandom)),
);

it.layer(layer)("FactoryService", (it) => {
  it.effect("keeps role bindings, notes, and a closed run on the project", () =>
    Effect.gen(function* () {
      const factory = yield* Factory.FactoryService;
      const projectId = ProjectId.make("project-factory");

      yield* factory.setRole({
        projectId,
        role: "implementation",
        providerInstanceId: ProviderInstanceId.make("codex"),
        model: "gpt-5",
      });
      yield* factory.upsertNote({
        projectId,
        kind: "decision",
        status: "accepted",
        title: "Memory lives on the project",
        body: "A new thread should load this note.",
        source: "user",
      });
      const started = yield* factory.startRun({
        projectId,
        title: "First loop",
        brief: "Save one decision and close the run.",
      });
      const run = started.runs[0];
      assert.ok(run);
      yield* factory.checkpointRun({
        projectId,
        runId: run.id,
        summary: "Decision saved.",
      });
      const closed = yield* factory.closeRun({
        projectId,
        runId: run.id,
        status: "accepted",
        outcome: "The project kept the decision after the run closed.",
        source: "user",
      });

      const implementation = closed.roles.find((role) => role.role === "implementation");
      assert.strictEqual(implementation?.model, "gpt-5");
      assert.strictEqual(closed.runs[0]?.status, "accepted");
      assert.ok(closed.notes.some((note) => note.title === "Memory lives on the project"));
      assert.ok(closed.notes.some((note) => note.title === "First loop closeout"));
    }),
  );
});
