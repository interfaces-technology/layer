import * as Schema from "effect/Schema";

import {
  IsoDateTime,
  ProjectId,
  ThreadId,
  TrimmedNonEmptyString,
  TrimmedString,
} from "./baseSchemas.ts";
import { ProviderInstanceId } from "./providerInstance.ts";

export const FactoryNoteId = TrimmedNonEmptyString.pipe(Schema.brand("FactoryNoteId"));
export type FactoryNoteId = typeof FactoryNoteId.Type;

export const FactoryRunId = TrimmedNonEmptyString.pipe(Schema.brand("FactoryRunId"));
export type FactoryRunId = typeof FactoryRunId.Type;

export const FactoryRole = Schema.Literals([
  "orchestrator",
  "implementation",
  "review",
  "research",
  "test",
]);
export type FactoryRole = typeof FactoryRole.Type;

export const FACTORY_ROLES: ReadonlyArray<FactoryRole> = [
  "orchestrator",
  "implementation",
  "review",
  "research",
  "test",
];

export const FactoryNoteKind = Schema.Literals([
  "note",
  "decision",
  "constraint",
  "question",
  "lesson",
  "evidence",
]);
export type FactoryNoteKind = typeof FactoryNoteKind.Type;

export const FactoryNoteStatus = Schema.Literals(["proposed", "accepted", "superseded"]);
export type FactoryNoteStatus = typeof FactoryNoteStatus.Type;

export const FactoryRunStatus = Schema.Literals([
  "running",
  "review",
  "accepted",
  "blocked",
  "cancelled",
]);
export type FactoryRunStatus = typeof FactoryRunStatus.Type;

const Title = TrimmedNonEmptyString.check(Schema.isMaxLength(200));
const Body = TrimmedString.check(Schema.isMaxLength(4_000));
const ModelName = TrimmedNonEmptyString.check(Schema.isMaxLength(200));

export const FactoryRoleBinding = Schema.Struct({
  role: FactoryRole,
  providerInstanceId: Schema.NullOr(ProviderInstanceId),
  model: Schema.NullOr(ModelName),
  updatedAt: IsoDateTime,
});
export type FactoryRoleBinding = typeof FactoryRoleBinding.Type;

export const FactoryNote = Schema.Struct({
  id: FactoryNoteId,
  projectId: ProjectId,
  runId: Schema.NullOr(FactoryRunId),
  kind: FactoryNoteKind,
  status: FactoryNoteStatus,
  title: Title,
  body: Body,
  source: TrimmedNonEmptyString.check(Schema.isMaxLength(80)),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});
export type FactoryNote = typeof FactoryNote.Type;

export const FactoryCheckpoint = Schema.Struct({
  at: IsoDateTime,
  summary: TrimmedNonEmptyString.check(Schema.isMaxLength(1_000)),
});
export type FactoryCheckpoint = typeof FactoryCheckpoint.Type;

export const FactoryRun = Schema.Struct({
  id: FactoryRunId,
  projectId: ProjectId,
  threadId: Schema.NullOr(ThreadId),
  title: Title,
  brief: Body,
  status: FactoryRunStatus,
  outcome: Schema.NullOr(Body),
  checkpoints: Schema.Array(FactoryCheckpoint),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
  closedAt: Schema.NullOr(IsoDateTime),
});
export type FactoryRun = typeof FactoryRun.Type;

export const FactorySnapshot = Schema.Struct({
  projectId: ProjectId,
  roles: Schema.Array(FactoryRoleBinding),
  notes: Schema.Array(FactoryNote),
  runs: Schema.Array(FactoryRun),
});
export type FactorySnapshot = typeof FactorySnapshot.Type;

export const FactorySubscribeInput = Schema.Struct({
  projectId: ProjectId,
});
export type FactorySubscribeInput = typeof FactorySubscribeInput.Type;

export const FactorySetRoleInput = Schema.Struct({
  projectId: ProjectId,
  role: FactoryRole,
  providerInstanceId: Schema.NullOr(ProviderInstanceId),
  model: Schema.NullOr(ModelName),
});
export type FactorySetRoleInput = typeof FactorySetRoleInput.Type;

export const FactoryUpsertNoteInput = Schema.Struct({
  projectId: ProjectId,
  id: Schema.optionalKey(FactoryNoteId),
  runId: Schema.optionalKey(Schema.NullOr(FactoryRunId)),
  kind: FactoryNoteKind,
  status: FactoryNoteStatus,
  title: Title,
  body: Body,
});
export type FactoryUpsertNoteInput = typeof FactoryUpsertNoteInput.Type;

export const FactoryDeleteNoteInput = Schema.Struct({
  projectId: ProjectId,
  id: FactoryNoteId,
});
export type FactoryDeleteNoteInput = typeof FactoryDeleteNoteInput.Type;

export const FactoryStartRunInput = Schema.Struct({
  projectId: ProjectId,
  title: Title,
  brief: Body,
  threadId: Schema.optionalKey(Schema.NullOr(ThreadId)),
});
export type FactoryStartRunInput = typeof FactoryStartRunInput.Type;

export const FactoryCheckpointRunInput = Schema.Struct({
  projectId: ProjectId,
  runId: FactoryRunId,
  summary: TrimmedNonEmptyString.check(Schema.isMaxLength(1_000)),
  status: Schema.optionalKey(Schema.Literals(["running", "review", "blocked"])),
});
export type FactoryCheckpointRunInput = typeof FactoryCheckpointRunInput.Type;

export const FactoryCloseRunInput = Schema.Struct({
  projectId: ProjectId,
  runId: FactoryRunId,
  status: Schema.Literals(["accepted", "blocked", "cancelled"]),
  outcome: Body,
});
export type FactoryCloseRunInput = typeof FactoryCloseRunInput.Type;

export class FactoryError extends Schema.TaggedError<FactoryError>()("FactoryError", {
  message: Schema.String,
}) {}
