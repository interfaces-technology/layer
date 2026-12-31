import { useAtomValue } from "@effect/atom-react";
import {
  factoryNoteKindLabel,
  factoryRoleLabel,
  factoryRunStatusLabel,
} from "@t3tools/client-runtime/factory-presentation";
import { resolveProviderInstanceDisplayName } from "@t3tools/client-runtime/state/provider-instance-display";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import {
  FACTORY_ROLES,
  type FactoryNoteKind,
  type FactoryRole,
  type FactorySnapshot,
} from "@t3tools/contracts/factory";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { T, useGT, useMessages } from "gt-react";

import { useAtomCommand } from "../../state/use-atom-command";
import { providersIgnoringCheckedAtAtom, serverEnvironment } from "../../state/server";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { SettingsRow, SettingsSection } from "./settingsLayout";

const NOTE_KINDS: ReadonlyArray<FactoryNoteKind> = [
  "note",
  "decision",
  "constraint",
  "question",
  "lesson",
  "evidence",
];

const NONE = "__none__";

export function ProjectFactorySettings(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly canEdit: boolean;
}) {
  const gt = useGT();
  const m = useMessages();
  const query = useAtomValue(
    serverEnvironment.factoryLive({
      environmentId: props.environmentId,
      input: { projectId: props.projectId },
    }),
  );
  const snapshot = AsyncResult.getOrElse(query, () => null);
  const providers = useAtomValue(providersIgnoringCheckedAtAtom(props.environmentId)).filter(
    (provider) => provider.installed && provider.enabled,
  );
  const setRole = useAtomCommand(serverEnvironment.setFactoryRole, "factory role");
  const upsertNote = useAtomCommand(serverEnvironment.upsertFactoryNote, "factory note");
  const deleteNote = useAtomCommand(serverEnvironment.deleteFactoryNote, "factory note delete");
  const startRun = useAtomCommand(serverEnvironment.startFactoryRun, "factory run");
  const closeRun = useAtomCommand(serverEnvironment.closeFactoryRun, "factory run close");

  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteKind, setNoteKind] = useState<FactoryNoteKind>("note");
  const [runTitle, setRunTitle] = useState("");
  const [runBrief, setRunBrief] = useState("");
  const [outcome, setOutcome] = useState("");

  const activeRun = snapshot?.runs.find(
    (run) => run.status === "running" || run.status === "review" || run.status === "blocked",
  );

  return (
    <SettingsSection
      title={gt`Project memory`}
      description={gt`Layer remembers decisions and who does the work on this project.`}
    >
      <div className="flex flex-col gap-4 px-3 py-3 sm:px-4">
        <RoleEditor
          snapshot={snapshot}
          providers={providers}
          canEdit={props.canEdit}
          onSave={(role, providerInstanceId, model) =>
            void setRole({
              environmentId: props.environmentId,
              input: {
                projectId: props.projectId,
                role,
                providerInstanceId:
                  providerInstanceId.trim() === ""
                    ? null
                    : ProviderInstanceId.make(providerInstanceId.trim()),
                model: model.trim() === "" ? null : model.trim(),
              },
            })
          }
        />

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-foreground">
            <T>What this project remembers</T>
          </p>
          {snapshot?.notes.length ? (
            <ul className="flex flex-col gap-2">
              {snapshot.notes.map((note) => (
                <li key={note.id} className="rounded-lg border border-border px-3 py-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{note.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {factoryNoteKindLabel(note.kind, m)}
                      </p>
                      {note.body ? <p className="mt-1 text-sm">{note.body}</p> : null}
                    </div>
                    {props.canEdit ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void deleteNote({
                            environmentId: props.environmentId,
                            input: { projectId: props.projectId, id: note.id },
                          })
                        }
                      >
                        <T>Delete</T>
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              <T>Nothing remembered yet.</T>
            </p>
          )}
          {props.canEdit ? (
            <div className="flex flex-col gap-2">
              <Input
                value={noteTitle}
                onChange={(event) => setNoteTitle(event.target.value)}
                placeholder={gt`Title`}
                aria-label={gt`Title`}
              />
              <Textarea
                value={noteBody}
                onChange={(event) => setNoteBody(event.target.value)}
                placeholder={gt`What should this project remember?`}
                aria-label={gt`Note body`}
              />
              <Select
                value={noteKind}
                onValueChange={(value) => {
                  if (typeof value === "string") setNoteKind(value as FactoryNoteKind);
                }}
              >
                <SelectTrigger size="sm" aria-label={gt`Kind`}>
                  <SelectValue>{factoryNoteKindLabel(noteKind, m)}</SelectValue>
                </SelectTrigger>
                <SelectPopup>
                  {NOTE_KINDS.map((kind) => (
                    <SelectItem key={kind} hideIndicator value={kind}>
                      {factoryNoteKindLabel(kind, m)}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
              <Button
                size="sm"
                disabled={noteTitle.trim() === ""}
                onClick={() => {
                  void upsertNote({
                    environmentId: props.environmentId,
                    input: {
                      projectId: props.projectId,
                      kind: noteKind,
                      status: "accepted",
                      title: noteTitle.trim(),
                      body: noteBody.trim(),
                    },
                  }).then(() => {
                    setNoteTitle("");
                    setNoteBody("");
                  });
                }}
              >
                <T>Remember this</T>
              </Button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-foreground">
            <T>Work</T>
          </p>
          {snapshot?.runs.length ? (
            <ul className="flex flex-col gap-2">
              {snapshot.runs.map((run) => (
                <li key={run.id} className="rounded-lg border border-border px-3 py-2">
                  <p className="text-sm font-medium">{run.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {factoryRunStatusLabel(run.status, m)}
                  </p>
                  <p className="mt-1 text-sm">{run.brief}</p>
                  {run.outcome ? <p className="mt-1 text-sm">{run.outcome}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              <T>No work started yet.</T>
            </p>
          )}
          {props.canEdit && activeRun === undefined ? (
            <div className="flex flex-col gap-2">
              <Input
                value={runTitle}
                onChange={(event) => setRunTitle(event.target.value)}
                placeholder={gt`What should we do?`}
                aria-label={gt`Work title`}
              />
              <Textarea
                value={runBrief}
                onChange={(event) => setRunBrief(event.target.value)}
                placeholder={gt`Describe the outcome.`}
                aria-label={gt`Work brief`}
              />
              <Button
                size="sm"
                disabled={runTitle.trim() === "" || runBrief.trim() === ""}
                onClick={() => {
                  void startRun({
                    environmentId: props.environmentId,
                    input: {
                      projectId: props.projectId,
                      title: runTitle.trim(),
                      brief: runBrief.trim(),
                    },
                  }).then(() => {
                    setRunTitle("");
                    setRunBrief("");
                  });
                }}
              >
                <T>Start</T>
              </Button>
            </div>
          ) : null}
          {props.canEdit && activeRun !== undefined ? (
            <div className="flex flex-col gap-2">
              <Textarea
                value={outcome}
                onChange={(event) => setOutcome(event.target.value)}
                placeholder={gt`What was finished?`}
                aria-label={gt`What was finished?`}
              />
              <Button
                size="sm"
                disabled={outcome.trim() === ""}
                onClick={() => {
                  void closeRun({
                    environmentId: props.environmentId,
                    input: {
                      projectId: props.projectId,
                      runId: activeRun.id,
                      status: "accepted",
                      outcome: outcome.trim(),
                    },
                  }).then(() => setOutcome(""));
                }}
              >
                <T>Mark done</T>
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </SettingsSection>
  );
}

function RoleEditor(props: {
  readonly snapshot: FactorySnapshot | null;
  readonly providers: ReadonlyArray<ServerProvider>;
  readonly canEdit: boolean;
  readonly onSave: (role: FactoryRole, providerInstanceId: string, model: string) => void;
}) {
  const m = useMessages();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-foreground">
        <T>Who does the work</T>
      </p>
      {FACTORY_ROLES.map((role) => {
        const binding = props.snapshot?.roles.find((entry) => entry.role === role);
        return (
          <RoleRow
            key={`${role}:${binding?.providerInstanceId ?? ""}:${binding?.model ?? ""}`}
            role={role}
            roleLabel={factoryRoleLabel(role, m)}
            providers={props.providers}
            providerInstanceId={binding?.providerInstanceId ?? ""}
            model={binding?.model ?? ""}
            canEdit={props.canEdit}
            onSave={props.onSave}
          />
        );
      })}
    </div>
  );
}

function RoleRow(props: {
  readonly role: FactoryRole;
  readonly roleLabel: string;
  readonly providers: ReadonlyArray<ServerProvider>;
  readonly providerInstanceId: string;
  readonly model: string;
  readonly canEdit: boolean;
  readonly onSave: (role: FactoryRole, providerInstanceId: string, model: string) => void;
}) {
  const gt = useGT();
  const selected = props.providers.find(
    (provider) => provider.instanceId === props.providerInstanceId,
  );
  const models = selected?.models ?? [];
  return (
    <SettingsRow
      title={props.roleLabel}
      control={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={props.providerInstanceId === "" ? NONE : props.providerInstanceId}
            disabled={!props.canEdit}
            onValueChange={(value) => {
              if (typeof value !== "string") return;
              if (value === NONE) {
                props.onSave(props.role, "", "");
                return;
              }
              const provider = props.providers.find((entry) => entry.instanceId === value);
              const model = provider?.models[0]?.slug ?? "default";
              props.onSave(props.role, value, model);
            }}
          >
            <SelectTrigger size="sm" aria-label={gt`${{ role: props.roleLabel }} agent`}>
              <SelectValue>
                {selected ? resolveProviderInstanceDisplayName(selected) : gt`Any agent`}
              </SelectValue>
            </SelectTrigger>
            <SelectPopup>
              <SelectItem hideIndicator value={NONE}>
                {gt`Any agent`}
              </SelectItem>
              {props.providers.map((provider) => (
                <SelectItem key={provider.instanceId} hideIndicator value={provider.instanceId}>
                  {resolveProviderInstanceDisplayName(provider)}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
          <Select
            value={props.model === "" ? NONE : props.model}
            disabled={!props.canEdit || selected === undefined}
            onValueChange={(value) => {
              if (typeof value !== "string") return;
              if (value === NONE) {
                props.onSave(props.role, "", "");
                return;
              }
              props.onSave(props.role, props.providerInstanceId, value);
            }}
          >
            <SelectTrigger size="sm" aria-label={gt`${{ role: props.roleLabel }} model`}>
              <SelectValue>
                {models.find((model) => model.slug === props.model)?.name ??
                  (props.model === ""
                    ? gt`Any model`
                    : props.model === "default"
                      ? gt`Default`
                      : props.model)}
              </SelectValue>
            </SelectTrigger>
            <SelectPopup>
              <SelectItem hideIndicator value={NONE}>
                {gt`Any model`}
              </SelectItem>
              {models.map((model) => (
                <SelectItem key={model.slug} hideIndicator value={model.slug}>
                  {model.name}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
      }
    />
  );
}
