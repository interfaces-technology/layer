import type { FactoryNoteKind, FactoryRole, FactoryRunStatus } from "@t3tools/contracts/factory";
import { mSource, msg, type M, type Msg } from "gt-i18n";

const ROLE_LABELS: Readonly<Record<FactoryRole, string | Msg>> = {
  orchestrator: msg("Planning"),
  implementation: msg("Building"),
  review: msg("Checking"),
  research: msg("Research"),
  test: msg("Testing"),
};

const NOTE_KIND_LABELS: Readonly<Record<FactoryNoteKind, string | Msg>> = {
  note: msg({ context: "factory memory kind" })`Note`,
  decision: msg({ context: "factory memory kind" })`Decision`,
  constraint: msg({ context: "factory memory kind" })`Limit`,
  question: msg({ context: "factory memory kind" })`Question`,
  lesson: msg({ context: "factory memory kind" })`Lesson`,
  evidence: msg({ context: "factory memory kind" })`Proof`,
};

const RUN_STATUS_LABELS: Readonly<Record<FactoryRunStatus, string | Msg>> = {
  running: msg("In progress"),
  review: msg("Ready to review"),
  accepted: msg("Done"),
  blocked: msg("Stuck"),
  cancelled: msg("Stopped"),
};

export function factoryRoleLabel(role: FactoryRole, resolve: M = mSource): string {
  return resolve(ROLE_LABELS[role]);
}

export function factoryNoteKindLabel(kind: FactoryNoteKind, resolve: M = mSource): string {
  return resolve(NOTE_KIND_LABELS[kind]);
}

export function factoryRunStatusLabel(status: FactoryRunStatus, resolve: M = mSource): string {
  return resolve(RUN_STATUS_LABELS[status]);
}
