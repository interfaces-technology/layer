import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import {
  FACTORY_ROLES,
  type FactoryNoteKind,
  type FactoryRole,
  type FactorySnapshot,
} from "@t3tools/contracts/factory";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { T, useGT } from "gt-react";

import { useAtomCommand } from "../../state/use-atom-command";
import { serverEnvironment } from "../../state/server";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { SettingsRow, SettingsSection } from "./settingsLayout";

const NOTE_KINDS: ReadonlyArray<FactoryNoteKind> = [
  "decision",
  "constraint",
  "question",
  "lesson",
  "evidence",
  "note",
];

export function ProjectFactorySettings(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly canEdit: boolean;
}) {
  const gt = useGT();
  const query = useAtomValue(
    serverEnvironment.factoryLive({
      environmentId: props.environmentId,
      input: { projectId: props.projectId },
    }),
  );
  const snapshot = AsyncResult.getOrElse(query, () => null);
  const setRole = useAtomCommand(serverEnvironment.setFactoryRole, "factory role");
  const upsertNote = useAtomCommand(serverEnvironment.upsertFactoryNote, "factory note");
  const deleteNote = useAtomCommand(serverEnvironment.deleteFactoryNote, "factory note delete");
  const startRun = useAtomCommand(serverEnvironment.startFactoryRun, "factory run");
  const closeRun = useAtomCommand(serverEnvironment.closeFactoryRun, "factory run close");

  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteKind, setNoteKind] = useState<FactoryNoteKind>("decision");
  const [runTitle, setRunTitle] = useState("");
  const [runBrief, setRunBrief] = useState("");
  const [outcome, setOutcome] = useState("");

  const activeRun = snapshot?.runs.find(
    (run) => run.status === "running" || run.status === "review" || run.status === "blocked",
  );

  return (
    <SettingsSection
      title={gt`Factory`}
      description={gt`Project memory, role models, and factory runs stay with this project.`}
    >
      <div className="flex flex-col gap-4 px-3 py-3 sm:px-4">
        <RoleEditor
          snapshot={snapshot}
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
            <T>Memory</T>
          </p>
          {snapshot?.notes.length ? (
            <ul className="flex flex-col gap-2">
              {snapshot.notes.map((note) => (
                <li key={note.id} className="rounded-lg border border-border px-3 py-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{note.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {note.kind} · {note.status}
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
              <T>No memory notes yet.</T>
            </p>
          )}
          {props.canEdit ? (
            <div className="flex flex-col gap-2">
              <Input
                value={noteTitle}
                onChange={(event) => setNoteTitle(event.target.value)}
                placeholder={gt`Note title`}
                aria-label={gt`Note title`}
              />
              <Textarea
                value={noteBody}
                onChange={(event) => setNoteBody(event.target.value)}
                placeholder={gt`What should this project remember?`}
                aria-label={gt`Note body`}
              />
              <div className="flex flex-wrap gap-2">
                {NOTE_KINDS.map((kind) => (
                  <Button
                    key={kind}
                    size="sm"
                    variant={noteKind === kind ? "default" : "outline"}
                    onClick={() => setNoteKind(kind)}
                  >
                    {kind}
                  </Button>
                ))}
              </div>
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
                <T>Save note</T>
              </Button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-foreground">
            <T>Runs</T>
          </p>
          {snapshot?.runs.length ? (
            <ul className="flex flex-col gap-2">
              {snapshot.runs.map((run) => (
                <li key={run.id} className="rounded-lg border border-border px-3 py-2">
                  <p className="text-sm font-medium">{run.title}</p>
                  <p className="text-xs text-muted-foreground">{run.status}</p>
                  <p className="mt-1 text-sm">{run.brief}</p>
                  {run.outcome ? <p className="mt-1 text-sm">{run.outcome}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              <T>No factory runs yet.</T>
            </p>
          )}
          {props.canEdit && activeRun === undefined ? (
            <div className="flex flex-col gap-2">
              <Input
                value={runTitle}
                onChange={(event) => setRunTitle(event.target.value)}
                placeholder={gt`Run title`}
                aria-label={gt`Run title`}
              />
              <Textarea
                value={runBrief}
                onChange={(event) => setRunBrief(event.target.value)}
                placeholder={gt`What should this run accomplish?`}
                aria-label={gt`Run brief`}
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
                <T>Start run</T>
              </Button>
            </div>
          ) : null}
          {props.canEdit && activeRun !== undefined ? (
            <div className="flex flex-col gap-2">
              <Textarea
                value={outcome}
                onChange={(event) => setOutcome(event.target.value)}
                placeholder={gt`Closeout outcome`}
                aria-label={gt`Closeout outcome`}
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
                <T>Accept and close run</T>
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
  readonly canEdit: boolean;
  readonly onSave: (role: FactoryRole, providerInstanceId: string, model: string) => void;
}) {
  const gt = useGT();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-foreground">
        <T>Roles</T>
      </p>
      {FACTORY_ROLES.map((role) => {
        const binding = props.snapshot?.roles.find((entry) => entry.role === role);
        return (
          <RoleRow
            key={`${role}:${binding?.providerInstanceId ?? ""}:${binding?.model ?? ""}`}
            role={role}
            providerInstanceId={binding?.providerInstanceId ?? ""}
            model={binding?.model ?? ""}
            canEdit={props.canEdit}
            saveLabel={gt`Save role`}
            onSave={props.onSave}
          />
        );
      })}
    </div>
  );
}

function RoleRow(props: {
  readonly role: FactoryRole;
  readonly providerInstanceId: string;
  readonly model: string;
  readonly canEdit: boolean;
  readonly saveLabel: string;
  readonly onSave: (role: FactoryRole, providerInstanceId: string, model: string) => void;
}) {
  const [providerInstanceId, setProviderInstanceId] = useState(props.providerInstanceId);
  const [model, setModel] = useState(props.model);
  return (
    <SettingsRow
      title={props.role}
      control={
        <div className="flex flex-wrap items-center gap-2">
          <Input
            size="sm"
            value={providerInstanceId}
            disabled={!props.canEdit}
            onChange={(event) => setProviderInstanceId(event.target.value)}
            aria-label={`${props.role} provider`}
            placeholder="provider"
          />
          <Input
            size="sm"
            value={model}
            disabled={!props.canEdit}
            onChange={(event) => setModel(event.target.value)}
            aria-label={`${props.role} model`}
            placeholder="model"
          />
          {props.canEdit ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => props.onSave(props.role, providerInstanceId, model)}
            >
              {props.saveLabel}
            </Button>
          ) : null}
        </div>
      }
    />
  );
}
