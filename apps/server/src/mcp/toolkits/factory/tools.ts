import {
  FactoryCheckpointRunInput,
  FactoryCloseRunInput,
  FactoryNoteId,
  FactoryRole,
  FactoryRunId,
  FactorySnapshot,
  FactoryStartRunInput,
  FactoryUpsertNoteInput,
} from "@t3tools/contracts/factory";
import { OrchestratorMcpFailure } from "@t3tools/contracts/orchestratorMcp";
import * as Schema from "effect/Schema";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";

import * as Factory from "../../../factory/FactoryService.ts";
import * as ThreadManagementService from "../../../orchestration-v2/ThreadManagementService.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";

const shared = {
  failure: OrchestratorMcpFailure,
  failureMode: "return" as const,
  dependencies: [
    McpInvocationContext.McpInvocationContext,
    ThreadManagementService.ThreadManagementService,
    Factory.FactoryService,
  ],
};

const MemoryReadTool = Tool.make("t3_factory_memory_read", {
  ...shared,
  description:
    "Read this project's factory memory: role bindings, notes, and runs. Use it before planning or continuing work. Accepted notes are current; proposed notes are not decisions.",
  success: FactorySnapshot,
})
  .annotate(Tool.Title, "Read project memory")
  .annotate(Tool.Readonly, true)
  .annotate(Tool.Destructive, false);

const MemoryWriteTool = Tool.make("t3_factory_memory_write", {
  ...shared,
  description:
    "Save a project memory note. Use kind decision, constraint, question, lesson, evidence, or note. Mark a decision accepted only when the user or the closeout confirmed it. Pass id to update an existing note.",
  parameters: Schema.Struct({
    id: Schema.optionalKey(FactoryNoteId),
    runId: Schema.optionalKey(FactoryUpsertNoteInput.fields.runId),
    kind: FactoryUpsertNoteInput.fields.kind,
    status: FactoryUpsertNoteInput.fields.status,
    title: FactoryUpsertNoteInput.fields.title,
    body: FactoryUpsertNoteInput.fields.body,
  }),
  success: FactorySnapshot,
})
  .annotate(Tool.Title, "Write project memory")
  .annotate(Tool.Destructive, false);

const MemoryDeleteTool = Tool.make("t3_factory_memory_delete", {
  ...shared,
  description: "Delete a project memory note only when the user asks.",
  parameters: Schema.Struct({ id: FactoryNoteId }),
  success: FactorySnapshot,
})
  .annotate(Tool.Title, "Delete project memory")
  .annotate(Tool.Destructive, true);

const RoleSetTool = Tool.make("t3_factory_role_set", {
  ...shared,
  description:
    "Bind a factory role to a provider instance and model, or clear both to leave the role unbound. Roles: orchestrator, implementation, review, research, test.",
  parameters: Schema.Struct({
    role: FactoryRole,
    providerInstanceId: Schema.NullOr(Schema.String),
    model: Schema.NullOr(Schema.String),
  }),
  success: FactorySnapshot,
})
  .annotate(Tool.Title, "Set factory role")
  .annotate(Tool.Destructive, false);

const RunStartTool = Tool.make("t3_factory_run_start", {
  ...shared,
  description:
    "Start a factory run for this project. The run keeps its own brief, checkpoints, and closeout.",
  parameters: Schema.Struct({
    title: FactoryStartRunInput.fields.title,
    brief: FactoryStartRunInput.fields.brief,
  }),
  success: FactorySnapshot,
})
  .annotate(Tool.Title, "Start factory run")
  .annotate(Tool.Destructive, false);

const RunCheckpointTool = Tool.make("t3_factory_run_checkpoint", {
  ...shared,
  description:
    "Add a checkpoint to an open factory run and optionally mark it running, review, or blocked.",
  parameters: Schema.Struct({
    runId: FactoryRunId,
    summary: FactoryCheckpointRunInput.fields.summary,
    status: Schema.optionalKey(FactoryCheckpointRunInput.fields.status),
  }),
  success: FactorySnapshot,
})
  .annotate(Tool.Title, "Checkpoint factory run")
  .annotate(Tool.Destructive, false);

const RunCloseTool = Tool.make("t3_factory_run_close", {
  ...shared,
  description:
    "Close a factory run as accepted, blocked, or cancelled. The outcome is saved into project memory.",
  parameters: Schema.Struct({
    runId: FactoryRunId,
    status: FactoryCloseRunInput.fields.status,
    outcome: FactoryCloseRunInput.fields.outcome,
  }),
  success: FactorySnapshot,
})
  .annotate(Tool.Title, "Close factory run")
  .annotate(Tool.Destructive, false);

export const FactoryToolkit = Toolkit.make(
  MemoryReadTool,
  MemoryWriteTool,
  MemoryDeleteTool,
  RoleSetTool,
  RunStartTool,
  RunCheckpointTool,
  RunCloseTool,
);
