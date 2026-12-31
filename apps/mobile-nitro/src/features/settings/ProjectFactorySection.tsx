import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { FACTORY_ROLES } from "@t3tools/contracts/factory";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { msg } from "gt-i18n";
import { useState } from "react";

import { useMessages } from "../../i18n/messages.ts";
import { serverEnvironment } from "../../state/server.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import { ActionRow, FieldRow, Note } from "./controls.tsx";
import { GroupedSection } from "../../ui/Grouped.tsx";
import { TextBlock } from "./controls.tsx";

export function ProjectFactorySection(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  readonly canEdit: boolean;
}) {
  const m = useMessages();
  const query = useAtomValue(
    serverEnvironment.factoryLive({
      environmentId: props.environmentId,
      input: { projectId: props.projectId },
    }),
  );
  const snapshot = AsyncResult.getOrElse(query, () => null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [runTitle, setRunTitle] = useState("");
  const [runBrief, setRunBrief] = useState("");
  const [outcome, setOutcome] = useState("");
  const activeRun = snapshot?.runs.find(
    (run) => run.status === "running" || run.status === "review" || run.status === "blocked",
  );

  return (
    <>
      <GroupedSection
        title={m(msg("Factory"))}
        footer={m(msg("Project memory, role models, and factory runs stay with this project."))}
      >
        {FACTORY_ROLES.map((role) => {
          const binding = snapshot?.roles.find((entry) => entry.role === role);
          return (
            <NitroRoleFields
              key={`${role}:${binding?.providerInstanceId ?? ""}:${binding?.model ?? ""}`}
              role={role}
              providerInstanceId={binding?.providerInstanceId ?? ""}
              model={binding?.model ?? ""}
              canEdit={props.canEdit}
              onSave={(providerInstanceId, model) =>
                void runAtomCommand(appAtomRegistry, serverEnvironment.setFactoryRole, {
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
          );
        })}
      </GroupedSection>
      <GroupedSection title={m(msg("Memory"))}>
        {snapshot?.notes.length ? (
          snapshot.notes.map((note) => (
            <TextBlock
              key={note.id}
              title={note.title}
              lines={[`${note.kind} · ${note.status}`, note.body].filter((line) => line.length > 0)}
            />
          ))
        ) : (
          <Note>{m(msg("No memory notes yet."))}</Note>
        )}
        {props.canEdit ? (
          <>
            <FieldRow
              placeholder={m(msg("Note title"))}
              defaultValue={noteTitle}
              onChange={setNoteTitle}
            />
            <FieldRow
              placeholder={m(msg("What should this project remember?"))}
              defaultValue={noteBody}
              multiline
              onChange={setNoteBody}
            />
            <ActionRow
              icon="square.and.pencil"
              title={m(msg("Save note"))}
              disabled={noteTitle.trim() === ""}
              onPress={() => {
                void runAtomCommand(appAtomRegistry, serverEnvironment.upsertFactoryNote, {
                  environmentId: props.environmentId,
                  input: {
                    projectId: props.projectId,
                    kind: "decision",
                    status: "accepted",
                    title: noteTitle.trim(),
                    body: noteBody.trim(),
                  },
                }).then(() => {
                  setNoteTitle("");
                  setNoteBody("");
                });
              }}
            />
          </>
        ) : null}
      </GroupedSection>
      <GroupedSection title={m(msg("Runs"))}>
        {snapshot?.runs.length ? (
          snapshot.runs.map((run) => (
            <TextBlock
              key={run.id}
              title={run.title}
              lines={[run.status, run.brief, run.outcome ?? ""].filter((line) => line.length > 0)}
            />
          ))
        ) : (
          <Note>{m(msg("No factory runs yet."))}</Note>
        )}
        {props.canEdit && activeRun === undefined ? (
          <>
            <FieldRow
              placeholder={m(msg("Run title"))}
              defaultValue={runTitle}
              onChange={setRunTitle}
            />
            <FieldRow
              placeholder={m(msg("What should this run accomplish?"))}
              defaultValue={runBrief}
              multiline
              onChange={setRunBrief}
            />
            <ActionRow
              icon="play"
              title={m(msg("Start run"))}
              disabled={runTitle.trim() === "" || runBrief.trim() === ""}
              onPress={() => {
                void runAtomCommand(appAtomRegistry, serverEnvironment.startFactoryRun, {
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
            />
          </>
        ) : null}
        {props.canEdit && activeRun !== undefined ? (
          <>
            <FieldRow
              placeholder={m(msg("Closeout outcome"))}
              defaultValue={outcome}
              multiline
              onChange={setOutcome}
            />
            <ActionRow
              icon="checkmark.circle"
              title={m(msg("Accept and close run"))}
              disabled={outcome.trim() === ""}
              onPress={() => {
                void runAtomCommand(appAtomRegistry, serverEnvironment.closeFactoryRun, {
                  environmentId: props.environmentId,
                  input: {
                    projectId: props.projectId,
                    runId: activeRun.id,
                    status: "accepted",
                    outcome: outcome.trim(),
                  },
                }).then(() => setOutcome(""));
              }}
            />
          </>
        ) : null}
      </GroupedSection>
    </>
  );
}

function NitroRoleFields(props: {
  readonly role: string;
  readonly providerInstanceId: string;
  readonly model: string;
  readonly canEdit: boolean;
  readonly onSave: (providerInstanceId: string, model: string) => void;
}) {
  const m = useMessages();
  const [providerInstanceId, setProviderInstanceId] = useState(props.providerInstanceId);
  const [model, setModel] = useState(props.model);
  return (
    <>
      <TextBlock title={props.role} lines={[]} />
      <FieldRow
        placeholder={m(msg("Provider"))}
        defaultValue={providerInstanceId}
        disabled={!props.canEdit}
        onChange={setProviderInstanceId}
      />
      <FieldRow
        placeholder={m(msg("Model"))}
        defaultValue={model}
        disabled={!props.canEdit}
        onChange={setModel}
      />
      {props.canEdit ? (
        <ActionRow
          icon="checkmark"
          title={m(msg("Save role"))}
          onPress={() => props.onSave(providerInstanceId, model)}
        />
      ) : null}
    </>
  );
}
