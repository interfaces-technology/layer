import type { ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  FACTORY_ROLES,
  FactoryCheckpoint,
  FactoryError,
  FactoryNote,
  FactoryNoteId,
  FactoryRoleBinding,
  FactoryRun,
  FactoryRunId,
  type FactoryCheckpointRunInput,
  type FactoryCloseRunInput,
  type FactorySetRoleInput,
  type FactorySnapshot,
  type FactoryStartRunInput,
  type FactoryUpsertNoteInput,
} from "@t3tools/contracts/factory";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";

const MAX_NOTES = 200;
const MAX_RUNS = 100;

export class FactoryService extends Context.Service<
  FactoryService,
  {
    readonly snapshot: (projectId: ProjectId) => Effect.Effect<FactorySnapshot, FactoryError>;
    readonly subscribe: (projectId: ProjectId) => Stream.Stream<FactorySnapshot, FactoryError>;
    readonly setRole: (input: FactorySetRoleInput) => Effect.Effect<FactorySnapshot, FactoryError>;
    readonly upsertNote: (
      input: FactoryUpsertNoteInput & { readonly source: string },
    ) => Effect.Effect<FactorySnapshot, FactoryError>;
    readonly deleteNote: (input: {
      readonly projectId: ProjectId;
      readonly id: FactoryNoteId;
    }) => Effect.Effect<FactorySnapshot, FactoryError>;
    readonly startRun: (
      input: FactoryStartRunInput,
    ) => Effect.Effect<FactorySnapshot, FactoryError>;
    readonly checkpointRun: (
      input: FactoryCheckpointRunInput,
    ) => Effect.Effect<FactorySnapshot, FactoryError>;
    readonly closeRun: (
      input: FactoryCloseRunInput & { readonly source: string },
    ) => Effect.Effect<FactorySnapshot, FactoryError>;
  }
>()("t3/factory/FactoryService") {}

const RoleRow = Schema.Struct({
  role: FactoryRoleBinding.fields.role,
  providerInstanceId: Schema.NullOr(Schema.String),
  model: Schema.NullOr(Schema.String),
  updatedAt: Schema.String,
});

const NoteRow = Schema.Struct({
  id: FactoryNoteId,
  projectId: Schema.String,
  runId: Schema.NullOr(FactoryRunId),
  kind: FactoryNote.fields.kind,
  status: FactoryNote.fields.status,
  title: Schema.String,
  body: Schema.String,
  source: Schema.String,
  createdAt: Schema.String,
  updatedAt: Schema.String,
});

const RunRow = Schema.Struct({
  id: FactoryRunId,
  projectId: Schema.String,
  threadId: Schema.NullOr(Schema.String),
  title: Schema.String,
  brief: Schema.String,
  status: FactoryRun.fields.status,
  outcome: Schema.NullOr(Schema.String),
  checkpoints: Schema.fromJsonString(Schema.Array(FactoryCheckpoint)),
  createdAt: Schema.String,
  updatedAt: Schema.String,
  closedAt: Schema.NullOr(Schema.String),
});

const decodeRoles = Schema.decodeUnknownEffect(Schema.Array(RoleRow));
const decodeNotes = Schema.decodeUnknownEffect(Schema.Array(NoteRow));
const decodeRuns = Schema.decodeUnknownEffect(Schema.Array(RunRow));
const encodeCheckpoints = Schema.encodeEffect(
  Schema.fromJsonString(Schema.Array(FactoryCheckpoint)),
);

const fail = (message: string) => new FactoryError({ message });
const isFactoryError = Schema.is(FactoryError);

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const random = yield* SecureRandom.SecureRandom;
  const changes = yield* PubSub.unbounded<ProjectId>();

  const nowIso = Effect.map(DateTime.now, DateTime.formatIso);

  const readSnapshot = Effect.fn("FactoryService.snapshot")(
    function* (projectId: ProjectId) {
      const roleRows = yield* sql`
        SELECT role, provider_instance_id AS "providerInstanceId", model, updated_at AS "updatedAt"
        FROM factory_role_bindings
        WHERE project_id = ${projectId}
      `;
      const noteRows = yield* sql`
        SELECT note_id AS "id", project_id AS "projectId", run_id AS "runId", kind, status, title, body,
          source, created_at AS "createdAt", updated_at AS "updatedAt"
        FROM factory_notes
        WHERE project_id = ${projectId}
        ORDER BY updated_at DESC
      `;
      const runRows = yield* sql`
        SELECT run_id AS "id", project_id AS "projectId", thread_id AS "threadId", title, brief, status,
          outcome, checkpoints_json AS "checkpoints", created_at AS "createdAt",
          updated_at AS "updatedAt", closed_at AS "closedAt"
        FROM factory_runs
        WHERE project_id = ${projectId}
        ORDER BY updated_at DESC
      `;
      const roles = yield* decodeRoles(roleRows);
      const notes = yield* decodeNotes(noteRows);
      const runs = yield* decodeRuns(runRows);
      const byRole = new Map(roles.map((row) => [row.role, row]));
      const stamp = yield* nowIso;
      return {
        projectId,
        roles: FACTORY_ROLES.map((role) => {
          const row = byRole.get(role);
          return {
            role,
            providerInstanceId: (row?.providerInstanceId ??
              null) as FactoryRoleBinding["providerInstanceId"],
            model: row?.model ?? null,
            updatedAt: row?.updatedAt ?? stamp,
          };
        }),
        notes: notes.map((row) => ({
          ...row,
          projectId: row.projectId as ProjectId,
        })),
        runs: runs.map((row) => ({
          ...row,
          projectId: row.projectId as ProjectId,
          threadId: row.threadId as ThreadId | null,
        })),
      } satisfies FactorySnapshot;
    },
    Effect.mapError(() => fail("Could not read project memory.")),
  );

  const notify = (projectId: ProjectId) => PubSub.publish(changes, projectId);

  const snapshot: FactoryService["Service"]["snapshot"] = readSnapshot;

  const subscribe: FactoryService["Service"]["subscribe"] = (projectId) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const subscription = yield* PubSub.subscribe(changes);
        const first = yield* readSnapshot(projectId);
        return Stream.concat(
          Stream.make(first),
          Stream.fromSubscription(subscription).pipe(
            Stream.filter((changed) => changed === projectId),
            Stream.mapEffect(() => readSnapshot(projectId)),
          ),
        );
      }),
    );

  const setRole: FactoryService["Service"]["setRole"] = Effect.fn("FactoryService.setRole")(
    function* (input) {
      if ((input.providerInstanceId === null) !== (input.model === null)) {
        return yield* fail("Choose both a provider and a model, or clear both.");
      }
      const updatedAt = yield* nowIso;
      yield* sql`
        INSERT INTO factory_role_bindings (project_id, role, provider_instance_id, model, updated_at)
        VALUES (
          ${input.projectId},
          ${input.role},
          ${input.providerInstanceId},
          ${input.model},
          ${updatedAt}
        )
        ON CONFLICT (project_id, role) DO UPDATE SET
          provider_instance_id = excluded.provider_instance_id,
          model = excluded.model,
          updated_at = excluded.updated_at
      `;
      yield* notify(input.projectId);
      return yield* readSnapshot(input.projectId);
    },
    Effect.mapError((error) => (isFactoryError(error) ? error : fail("Could not save the role."))),
  );

  const upsertNote: FactoryService["Service"]["upsertNote"] = Effect.fn(
    "FactoryService.upsertNote",
  )(
    function* (input) {
      const updatedAt = yield* nowIso;
      if (input.id !== undefined) {
        const existing = yield* sql`
          SELECT note_id FROM factory_notes
          WHERE note_id = ${input.id} AND project_id = ${input.projectId}
        `;
        if (existing.length === 0) return yield* fail("That memory note was not found.");
        yield* sql`
          UPDATE factory_notes
          SET run_id = ${input.runId ?? null}, kind = ${input.kind}, status = ${input.status},
            title = ${input.title}, body = ${input.body}, source = ${input.source}, updated_at = ${updatedAt}
          WHERE note_id = ${input.id}
        `;
      } else {
        const countRows = yield* sql`
          SELECT COUNT(*) AS "count" FROM factory_notes WHERE project_id = ${input.projectId}
        `;
        const count = Number((countRows[0] as { count: number } | undefined)?.count ?? 0);
        if (count >= MAX_NOTES) return yield* fail("This project already has 200 memory notes.");
        const id = FactoryNoteId.make(`factory-note:${yield* random.uuidV4()}`);
        yield* sql`
          INSERT INTO factory_notes (
            note_id, project_id, run_id, kind, status, title, body, source, created_at, updated_at
          ) VALUES (
            ${id}, ${input.projectId}, ${input.runId ?? null}, ${input.kind}, ${input.status},
            ${input.title}, ${input.body}, ${input.source}, ${updatedAt}, ${updatedAt}
          )
        `;
      }
      yield* notify(input.projectId);
      return yield* readSnapshot(input.projectId);
    },
    Effect.mapError((error) =>
      isFactoryError(error) ? error : fail("Could not save the memory note."),
    ),
  );

  const deleteNote: FactoryService["Service"]["deleteNote"] = Effect.fn(
    "FactoryService.deleteNote",
  )(
    function* (input) {
      yield* sql`
        DELETE FROM factory_notes
        WHERE note_id = ${input.id} AND project_id = ${input.projectId}
      `;
      yield* notify(input.projectId);
      return yield* readSnapshot(input.projectId);
    },
    Effect.mapError(() => fail("Could not delete the memory note.")),
  );

  const startRun: FactoryService["Service"]["startRun"] = Effect.fn("FactoryService.startRun")(
    function* (input) {
      const countRows = yield* sql`
        SELECT COUNT(*) AS "count" FROM factory_runs WHERE project_id = ${input.projectId}
      `;
      const count = Number((countRows[0] as { count: number } | undefined)?.count ?? 0);
      if (count >= MAX_RUNS) return yield* fail("This project already has 100 factory runs.");
      const now = yield* nowIso;
      const id = FactoryRunId.make(`factory-run:${yield* random.uuidV4()}`);
      const checkpoints = yield* encodeCheckpoints([]);
      yield* sql`
        INSERT INTO factory_runs (
          run_id, project_id, thread_id, title, brief, status, outcome, checkpoints_json,
          created_at, updated_at, closed_at
        ) VALUES (
          ${id}, ${input.projectId}, ${input.threadId ?? null}, ${input.title}, ${input.brief},
          ${"running"}, ${null}, ${checkpoints}, ${now}, ${now}, ${null}
        )
      `;
      yield* notify(input.projectId);
      return yield* readSnapshot(input.projectId);
    },
    Effect.mapError((error) =>
      isFactoryError(error) ? error : fail("Could not start the factory run."),
    ),
  );

  const loadRun = Effect.fn("FactoryService.loadRun")(function* (
    projectId: ProjectId,
    runId: FactoryRunId,
  ) {
    const rows = yield* sql`
        SELECT run_id AS "id", project_id AS "projectId", thread_id AS "threadId", title, brief, status,
          outcome, checkpoints_json AS "checkpoints", created_at AS "createdAt",
          updated_at AS "updatedAt", closed_at AS "closedAt"
        FROM factory_runs
        WHERE run_id = ${runId} AND project_id = ${projectId}
      `;
    const [run] = yield* decodeRuns(rows);
    if (run === undefined) return yield* fail("That factory run was not found.");
    return run;
  });

  const checkpointRun: FactoryService["Service"]["checkpointRun"] = Effect.fn(
    "FactoryService.checkpointRun",
  )(
    function* (input) {
      const run = yield* loadRun(input.projectId, input.runId);
      if (run.closedAt !== null) return yield* fail("That factory run is already closed.");
      const now = yield* nowIso;
      const checkpoints = yield* encodeCheckpoints([
        ...run.checkpoints,
        { at: now, summary: input.summary },
      ]);
      yield* sql`
        UPDATE factory_runs
        SET checkpoints_json = ${checkpoints}, status = ${input.status ?? run.status}, updated_at = ${now}
        WHERE run_id = ${input.runId}
      `;
      yield* notify(input.projectId);
      return yield* readSnapshot(input.projectId);
    },
    Effect.mapError((error) =>
      isFactoryError(error) ? error : fail("Could not save the checkpoint."),
    ),
  );

  const closeRun: FactoryService["Service"]["closeRun"] = Effect.fn("FactoryService.closeRun")(
    function* (input) {
      const run = yield* loadRun(input.projectId, input.runId);
      if (run.closedAt !== null) return yield* fail("That factory run is already closed.");
      const now = yield* nowIso;
      yield* sql`
        UPDATE factory_runs
        SET status = ${input.status}, outcome = ${input.outcome}, updated_at = ${now}, closed_at = ${now}
        WHERE run_id = ${input.runId}
      `;
      if (input.outcome.trim().length > 0) {
        yield* upsertNote({
          projectId: input.projectId,
          runId: input.runId,
          kind: input.status === "accepted" ? "lesson" : "note",
          status: "accepted",
          title: `${run.title} closeout`,
          body: input.outcome,
          source: input.source,
        });
      } else {
        yield* notify(input.projectId);
      }
      return yield* readSnapshot(input.projectId);
    },
    Effect.mapError((error) =>
      isFactoryError(error) ? error : fail("Could not close the factory run."),
    ),
  );

  return FactoryService.of({
    snapshot,
    subscribe,
    setRole,
    upsertNote,
    deleteNote,
    startRun,
    checkpointRun,
    closeRun,
  });
});

export const layer = Layer.effect(FactoryService, make);
