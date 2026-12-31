import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { FACTORY_ROLES, type FactoryRole } from "@t3tools/contracts/factory";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { T, useGT } from "gt-react-native";
import { useState } from "react";
import { View } from "react-native";

import { AppText as Text, AppTextInput } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import { serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";
import { SettingsSection } from "./components/SettingsSection";

export function ProjectFactorySection(props: {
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
    <SettingsSection title={gt`Factory`}>
      <View className="gap-3 p-4">
        <Text className="text-sm text-foreground-muted">
          <T>Project memory, role models, and factory runs stay with this project.</T>
        </Text>
        {FACTORY_ROLES.map((role) => (
          <MobileRoleRow
            key={role}
            role={role}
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
        {snapshot?.notes.map((note) => (
          <View key={note.id} className="gap-1">
            <Text className="text-base text-foreground">{note.title}</Text>
            <Text className="text-sm text-foreground-muted">
              {note.kind} · {note.status}
            </Text>
            {note.body ? <Text className="text-sm text-foreground">{note.body}</Text> : null}
          </View>
        ))}
        {props.canEdit ? (
          <View className="gap-2">
            <AppTextInput
              accessibilityLabel={gt`Note title`}
              placeholder={gt`Note title`}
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
              label={gt`Save note`}
              disabled={noteTitle.trim() === ""}
              onPress={() => {
                void upsertNote({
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
          </View>
        ) : null}
        {snapshot?.runs.map((run) => (
          <View key={run.id} className="gap-1">
            <Text className="text-base text-foreground">{run.title}</Text>
            <Text className="text-sm text-foreground-muted">{run.status}</Text>
            <Text className="text-sm text-foreground">{run.brief}</Text>
          </View>
        ))}
        {props.canEdit && activeRun === undefined ? (
          <View className="gap-2">
            <AppTextInput
              accessibilityLabel={gt`Run title`}
              placeholder={gt`Run title`}
              value={runTitle}
              onChangeText={setRunTitle}
              className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
            />
            <AppTextInput
              accessibilityLabel={gt`Run brief`}
              placeholder={gt`What should this run accomplish?`}
              value={runBrief}
              onChangeText={setRunBrief}
              className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
            />
            <Button
              label={gt`Start run`}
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
              accessibilityLabel={gt`Closeout outcome`}
              placeholder={gt`Closeout outcome`}
              value={outcome}
              onChangeText={setOutcome}
              className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
            />
            <Button
              label={gt`Accept and close run`}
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
  readonly providerInstanceId: string;
  readonly model: string;
  readonly canEdit: boolean;
  readonly onSave: (providerInstanceId: string, model: string) => void;
}) {
  const gt = useGT();
  const [providerInstanceId, setProviderInstanceId] = useState(props.providerInstanceId);
  const [model, setModel] = useState(props.model);
  return (
    <View className="gap-2">
      <Text className="text-sm font-t3-medium text-foreground">{props.role}</Text>
      <AppTextInput
        accessibilityLabel={gt`${{ role: props.role }} provider`}
        placeholder={gt`Provider`}
        value={providerInstanceId}
        editable={props.canEdit}
        onChangeText={setProviderInstanceId}
        className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
      />
      <AppTextInput
        accessibilityLabel={gt`${{ role: props.role }} model`}
        placeholder={gt`Model`}
        value={model}
        editable={props.canEdit}
        onChangeText={setModel}
        className="min-h-11 rounded-xl border-continuous bg-card px-3 text-base text-foreground"
      />
      {props.canEdit ? (
        <Button label={gt`Save role`} onPress={() => props.onSave(providerInstanceId, model)} />
      ) : null}
    </View>
  );
}
