import type { FactoryError } from "@t3tools/contracts/factory";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import * as Effect from "effect/Effect";

import * as Factory from "../../../factory/FactoryService.ts";
import * as McpToolAccess from "../../McpToolAccess.ts";
import { loadCaller } from "../../threadAccess.ts";
import { FactoryToolkit } from "./tools.ts";

const toFailure = (error: FactoryError) =>
  new OrchestratorMcpFailure({ code: "invalid_request", message: error.message });

const projectIdForCaller = Effect.fn("factory.projectIdForCaller")(function* () {
  const { caller } = yield* loadCaller();
  if (caller?.projectId === undefined) {
    return yield* new OrchestratorMcpFailure({
      code: "invalid_request",
      message: "Factory memory belongs to a project thread.",
    });
  }
  return caller.projectId;
});

const linkedCallers = { refused: "change this project's factory memory" } as const;

export const layer = McpToolAccess.toLayer(FactoryToolkit, {
  t3_factory_memory_read: McpToolAccess.reads(() =>
    Effect.gen(function* () {
      const projectId = yield* projectIdForCaller();
      const factory = yield* Factory.FactoryService;
      return yield* factory.snapshot(projectId).pipe(Effect.mapError(toFailure));
    }),
  ),
  t3_factory_memory_write: McpToolAccess.writes(
    (input) =>
      Effect.gen(function* () {
        const projectId = yield* projectIdForCaller();
        const factory = yield* Factory.FactoryService;
        return yield* factory
          .upsertNote({ ...input, projectId, source: "agent" })
          .pipe(Effect.mapError(toFailure));
      }),
    { linkedCallers },
  ),
  t3_factory_memory_delete: McpToolAccess.writes(
    ({ id }) =>
      Effect.gen(function* () {
        const projectId = yield* projectIdForCaller();
        const factory = yield* Factory.FactoryService;
        return yield* factory.deleteNote({ projectId, id }).pipe(Effect.mapError(toFailure));
      }),
    { linkedCallers },
  ),
  t3_factory_role_set: McpToolAccess.writes(
    ({ role, providerInstanceId, model }) =>
      Effect.gen(function* () {
        const projectId = yield* projectIdForCaller();
        const factory = yield* Factory.FactoryService;
        return yield* factory
          .setRole({
            projectId,
            role,
            providerInstanceId:
              providerInstanceId === null ? null : ProviderInstanceId.make(providerInstanceId),
            model,
          })
          .pipe(Effect.mapError(toFailure));
      }),
    { linkedCallers },
  ),
  t3_factory_run_start: McpToolAccess.writes(
    ({ title, brief }) =>
      Effect.gen(function* () {
        const { caller } = yield* loadCaller();
        const projectId = yield* projectIdForCaller();
        const factory = yield* Factory.FactoryService;
        return yield* factory
          .startRun({
            projectId,
            title,
            brief,
            threadId: caller?.id ?? null,
          })
          .pipe(Effect.mapError(toFailure));
      }),
    { linkedCallers },
  ),
  t3_factory_run_checkpoint: McpToolAccess.writes(
    (input) =>
      Effect.gen(function* () {
        const projectId = yield* projectIdForCaller();
        const factory = yield* Factory.FactoryService;
        return yield* factory
          .checkpointRun({ ...input, projectId })
          .pipe(Effect.mapError(toFailure));
      }),
    { linkedCallers },
  ),
  t3_factory_run_close: McpToolAccess.writes(
    (input) =>
      Effect.gen(function* () {
        const projectId = yield* projectIdForCaller();
        const factory = yield* Factory.FactoryService;
        return yield* factory
          .closeRun({ ...input, projectId, source: "agent" })
          .pipe(Effect.mapError(toFailure));
      }),
    { linkedCallers },
  ),
});
