import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE IF NOT EXISTS factory_role_bindings (
      project_id TEXT NOT NULL,
      role TEXT NOT NULL,
      provider_instance_id TEXT,
      model TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (project_id, role)
    )
  `;
  yield* sql`
    CREATE TABLE IF NOT EXISTS factory_notes (
      note_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      run_id TEXT,
      kind TEXT NOT NULL,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      source TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;
  yield* sql`
    CREATE INDEX IF NOT EXISTS factory_notes_project_updated
    ON factory_notes (project_id, updated_at)
  `;
  yield* sql`
    CREATE TABLE IF NOT EXISTS factory_runs (
      run_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      thread_id TEXT,
      title TEXT NOT NULL,
      brief TEXT NOT NULL,
      status TEXT NOT NULL,
      outcome TEXT,
      checkpoints_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      closed_at TEXT
    )
  `;
  yield* sql`
    CREATE INDEX IF NOT EXISTS factory_runs_project_updated
    ON factory_runs (project_id, updated_at)
  `;
});
