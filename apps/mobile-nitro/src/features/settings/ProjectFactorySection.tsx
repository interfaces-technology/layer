import { useAtomValue } from "@effect/atom-react";
import {
  factoryNoteKindLabel,
  factoryRoleLabel,
  factoryRunStatusLabel,
} from "@t3tools/client-runtime/factory-presentation";
import { resolveProviderInstanceDisplayName } from "@t3tools/client-runtime/state/provider-instance-display";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { FACTORY_ROLES } from "@t3tools/contracts/factory";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { msg } from "gt-i18n";
import { useState } from "react";

import { useMessages } from "../../i18n/messages.ts";
import { environmentPresentations } from "../../state/environments.ts";
import { serverEnvironment } from "../../state/server.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import { ActionRow, ChoiceRow, FieldRow, Note } from "./controls.tsx";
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
  const providers = (
    useAtomValue(environmentPresentations.providersByEnvironmentAtom).get(props.environmentId) ?? []
  ).filter((provider) => provider.installed && provider.enabled);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [runTitle, setRunTitle] = useState("");
  const [runBrief, setRunBrief] = useState("");
  const [outcome, setOutcome] = useState("");
  const activeRun = snapshot?.runs.find(
    (run) => run.status === "running" || run.status === "review" || run.status === "blocked",
  );

  const saveRole = (
    role: (typeof FACTORY_ROLES)[number],
    providerInstanceId: string,
    model: string,
  ) =>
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
    });

  return (
    <>
      <GroupedSection
        title={m(msg("Who does the work"))}
        footer={m(msg("Layer remembers decisions and who does the work on this project."))}
      >
        {FACTORY_ROLES.map((role) => {
          const binding = snapshot?.roles.find((entry) => entry.role === role);
          return (
            <NitroRoleFields
              key={`${role}:${binding?.providerInstanceId ?? ""}:${binding?.model ?? ""}`}
              roleLabel={factoryRoleLabel(role, m)}
              providers={providers}
              providerInstanceId={binding?.providerInstanceId ?? ""}
              model={binding?.model ?? ""}
              canEdit={props.canEdit}
              onSave={(providerInstanceId, model) => saveRole(role, providerInstanceId, model)}
            />
          );
        })}
      </GroupedSection>
      <GroupedSection title={m(msg("What this project remembers"))}>
        {snapshot?.notes.length ? (
          snapshot.notes.map((note) => (
            <TextBlock
              key={note.id}
              title={note.title}
              lines={[factoryNoteKindLabel(note.kind, m), note.body].filter(
                (line) => line.length > 0,
              )}
            />
          ))
        ) : (
          <Note>{m(msg("Nothing remembered yet."))}</Note>
        )}
        {props.canEdit ? (
          <>
            <FieldRow
              placeholder={m(msg("Title"))}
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
              title={m(msg("Remember this"))}
              disabled={noteTitle.trim() === ""}
              onPress={() => {
                void runAtomCommand(appAtomRegistry, serverEnvironment.upsertFactoryNote, {
                  environmentId: props.environmentId,
                  input: {
                    projectId: props.projectId,
                    kind: "note",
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
      <GroupedSection title={m(msg("Work"))}>
        {snapshot?.runs.length ? (
          snapshot.runs.map((run) => (
            <TextBlock
              key={run.id}
              title={run.title}
              lines={[factoryRunStatusLabel(run.status, m), run.brief, run.outcome ?? ""].filter(
                (line) => line.length > 0,
              )}
            />
          ))
        ) : (
          <Note>{m(msg("No work started yet."))}</Note>
        )}
        {props.canEdit && activeRun === undefined ? (
          <>
            <FieldRow
              placeholder={m(msg("What should we do?"))}
              defaultValue={runTitle}
              onChange={setRunTitle}
            />
            <FieldRow
              placeholder={m(msg("Describe the outcome."))}
              defaultValue={runBrief}
              multiline
              onChange={setRunBrief}
            />
            <ActionRow
              icon="play"
              title={m(msg("Start"))}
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
              placeholder={m(msg("What was finished?"))}
              defaultValue={outcome}
              multiline
              onChange={setOutcome}
            />
            <ActionRow
              icon="checkmark.circle"
              title={m(msg("Mark done"))}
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
  readonly roleLabel: string;
  readonly providers: ReadonlyArray<ServerProvider>;
  readonly providerInstanceId: string;
  readonly model: string;
  readonly canEdit: boolean;
  readonly onSave: (providerInstanceId: string, model: string) => void;
}) {
  const m = useMessages();
  const selected = props.providers.find(
    (provider) => provider.instanceId === props.providerInstanceId,
  );
  const models = selected?.models ?? [];
  return (
    <>
      <TextBlock title={props.roleLabel} lines={[]} />
      <ChoiceRow
        title={m(msg("Any agent"))}
        selected={props.providerInstanceId === ""}
        disabled={!props.canEdit}
        onPress={() => props.onSave("", "")}
      />
      {props.providers.map((provider) => (
        <ChoiceRow
          key={provider.instanceId}
          title={resolveProviderInstanceDisplayName(provider)}
          selected={props.providerInstanceId === provider.instanceId}
          disabled={!props.canEdit}
          onPress={() => props.onSave(provider.instanceId, provider.models[0]?.slug ?? "default")}
        />
      ))}
      {selected ? (
        <>
          <ChoiceRow
            title={m(msg("Any model"))}
            selected={props.model === ""}
            disabled={!props.canEdit}
            onPress={() => props.onSave("", "")}
          />
          {models.map((model) => (
            <ChoiceRow
              key={model.slug}
              title={model.name}
              selected={props.model === model.slug}
              disabled={!props.canEdit}
              onPress={() => props.onSave(props.providerInstanceId, model.slug)}
            />
          ))}
        </>
      ) : null}
    </>
  );
}
