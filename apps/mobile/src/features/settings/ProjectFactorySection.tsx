import { useAtomValue } from "@effect/atom-react";
import {
  factoryNoteKindLabel,
  factoryRoleLabel,
  factoryRunStatusLabel,
} from "@t3tools/client-runtime/factory-presentation";
import { resolveProviderInstanceDisplayName } from "@t3tools/client-runtime/state/provider-instance-display";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { FACTORY_ROLES, type FactoryRole } from "@t3tools/contracts/factory";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { T, useGT, useMessages } from "gt-react-native";
import { useState } from "react";
import { View } from "react-native";

import { AppText as Text, AppTextInput } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import { environmentPresentations } from "../../state/presentation";
import { serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";
import { SettingsSection } from "./components/SettingsSection";
import { SettingsSelectRow } from "./components/SettingsSelectRow";

export function ProjectFactorySection(props: {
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
  const providers = (
    useAtomValue(environmentPresentations.providersByEnvironmentAtom).get(props.environmentId) ?? []
  ).filter((provider) => provider.installed && provider.enabled);
  const setRole = useAtomCommand(serverEnvironment.setFactoryRole, "factory role");
  const upsertNote = useAtomCommand(serverEnvironment.upsertFactoryNote, "factory note");
  const startRun = useAtomCommand(serverEnvironment.startFactoryRun, "factory run");
  const closeRun = useAtomCommand(serverEnvironment.closeFactoryRun, "factory run close");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [runTitle, setRunTitle] = useState("");
  const [runBrief, setRunBrief] = useState("");
  const [outcome, setOutcome] = useState("");
  const activeRun = snapshot?.runs.find(
    (run) => run.status === "running" || run.status === "review" || run.status === "blocked",
  );

  return (
    <SettingsSection title={gt`Project memory`}>
      <View className="gap-3 p-4">
        <Text className="text-sm text-foreground-muted">
          <T>Layer remembers decisions and who does the work on this project.</T>
        </Text>
        <Text className="text-sm font-t3-medium text-foreground">
          <T>Who does the work</T>
        </Text>
        {FACTORY_ROLES.map((role) => (
          <MobileRoleRow
            key={role}
            role={role}
            providers={providers}
            providerInstanceId={
              snapshot?.roles.find((entry) => entry.role === role)?.providerInstanceId ?? ""
            }
            model={snapshot?.roles.find((entry) => entry.role === role)?.model ?? ""}
            canEdit={props.canEdit}
            onSave={(providerInstanceId, model) =>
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
        ))}
        <Text className="text-sm font-t3-medium text-foreground">
          <T>What this project remembers</T>
        </Text>
        {snapshot?.notes.map((note) => (
          <View key={note.id} className="gap-1">
            <Text className="text-base text-foreground">{note.title}</Text>
            <Text className="text-sm text-foreground-muted">
              {factoryNoteKindLabel(note.kind, m)}
            </Text>
            {note.body ? <Text className="text-sm text-foreground">{note.body}</Text> : null}
          </View>
        ))}
        {props.canEdit ? (
          <View className="gap-2">
            <AppTextInput
              accessibilityLabel={gt`Title`}
              placeholder={gt`Title`}
              value={noteTitle}
              onChangeText={setNoteTitle}
              className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
            />
            <AppTextInput
              accessibilityLabel={gt`Note body`}
              placeholder={gt`What should this project remember?`}
              value={noteBody}
              onChangeText={setNoteBody}
              className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
            />
            <Button
              label={gt`Remember this`}
              disabled={noteTitle.trim() === ""}
              onPress={() => {
                void upsertNote({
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
          </View>
        ) : null}
        <Text className="text-sm font-t3-medium text-foreground">
          <T>Work</T>
        </Text>
        {snapshot?.runs.map((run) => (
          <View key={run.id} className="gap-1">
            <Text className="text-base text-foreground">{run.title}</Text>
            <Text className="text-sm text-foreground-muted">
              {factoryRunStatusLabel(run.status, m)}
            </Text>
            <Text className="text-sm text-foreground">{run.brief}</Text>
          </View>
        ))}
        {props.canEdit && activeRun === undefined ? (
          <View className="gap-2">
            <AppTextInput
              accessibilityLabel={gt`Work title`}
              placeholder={gt`What should we do?`}
              value={runTitle}
              onChangeText={setRunTitle}
              className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
            />
            <AppTextInput
              accessibilityLabel={gt`Work brief`}
              placeholder={gt`Describe the outcome.`}
              value={runBrief}
              onChangeText={setRunBrief}
              className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
            />
            <Button
              label={gt`Start`}
              disabled={runTitle.trim() === "" || runBrief.trim() === ""}
              onPress={() => {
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
            />
          </View>
        ) : null}
        {props.canEdit && activeRun !== undefined ? (
          <View className="gap-2">
            <AppTextInput
              accessibilityLabel={gt`What was finished?`}
              placeholder={gt`What was finished?`}
              value={outcome}
              onChangeText={setOutcome}
              className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
            />
            <Button
              label={gt`Mark done`}
              disabled={outcome.trim() === ""}
              onPress={() => {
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
            />
          </View>
        ) : null}
      </View>
    </SettingsSection>
  );
}

function MobileRoleRow(props: {
  readonly role: FactoryRole;
  readonly providers: ReadonlyArray<ServerProvider>;
  readonly providerInstanceId: string;
  readonly model: string;
  readonly canEdit: boolean;
  readonly onSave: (providerInstanceId: string, model: string) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const selected = props.providers.find(
    (provider) => provider.instanceId === props.providerInstanceId,
  );
  const models = selected?.models ?? [];
  return (
    <View className="gap-1">
      <SettingsSelectRow
        label={factoryRoleLabel(props.role, m)}
        value={selected ? resolveProviderInstanceDisplayName(selected) : gt`Any agent`}
        actions={
          props.canEdit
            ? [
                { id: "__none__", title: gt`Any agent` },
                ...props.providers.map((provider) => ({
                  id: provider.instanceId,
                  title: resolveProviderInstanceDisplayName(provider),
                })),
              ]
            : []
        }
        onSelect={(id) => {
          if (id === "__none__") {
            props.onSave("", "");
            return;
          }
          const provider = props.providers.find((entry) => entry.instanceId === id);
          props.onSave(id, provider?.models[0]?.slug ?? "default");
        }}
      />
      <SettingsSelectRow
        label={gt`Model`}
        value={
          models.find((model) => model.slug === props.model)?.name ??
          (props.model === "" ? gt`Any model` : props.model)
        }
        actions={
          props.canEdit && selected
            ? [
                { id: "__none__", title: gt`Any model` },
                ...models.map((model) => ({ id: model.slug, title: model.name })),
              ]
            : []
        }
        onSelect={(id) =>
          props.onSave(
            id === "__none__" ? "" : props.providerInstanceId,
            id === "__none__" ? "" : id,
          )
        }
      />
    </View>
  );
}
