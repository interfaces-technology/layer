import type { FactorySnapshot } from "@t3tools/contracts/factory";

const BRIEFING_LIMIT = 3_500;

/** A bounded briefing injected into a project thread so later turns keep the durable record. */
export function formatFactoryBriefing(snapshot: FactorySnapshot): string | null {
  const accepted = snapshot.notes.filter((note) => note.status === "accepted");
  const openQuestions = snapshot.notes.filter(
    (note) => note.kind === "question" && note.status !== "superseded",
  );
  const proposed = snapshot.notes.filter((note) => note.status === "proposed");
  const activeRuns = snapshot.runs.filter(
    (run) => run.status === "running" || run.status === "review" || run.status === "blocked",
  );
  const boundRoles = snapshot.roles.filter(
    (role) => role.providerInstanceId !== null && role.model !== null,
  );
  if (
    accepted.length === 0 &&
    openQuestions.length === 0 &&
    proposed.length === 0 &&
    activeRuns.length === 0 &&
    boundRoles.length === 0
  ) {
    return null;
  }

  const lines = [
    "<factory_memory>",
    "Project memory for this factory. Accepted notes are current. Proposed notes are not decisions.",
    "Read the full record with t3_factory_memory_read. Save decisions with t3_factory_memory_write.",
    "When delegating, use the role binding below unless the user names another model.",
  ];

  if (boundRoles.length > 0) {
    lines.push("Roles:");
    for (const role of boundRoles) {
      lines.push(`- ${role.role}: ${role.providerInstanceId} / ${role.model}`);
    }
  }

  const appendNotes = (heading: string, notes: FactorySnapshot["notes"]) => {
    if (notes.length === 0) return;
    lines.push(heading);
    for (const note of notes.slice(0, 12)) {
      const body = note.body.trim();
      lines.push(body.length === 0 ? `- ${note.title}` : `- ${note.title}: ${body}`);
    }
  };
  appendNotes("Accepted notes:", accepted);
  appendNotes("Open questions:", openQuestions);
  appendNotes("Proposed notes:", proposed);

  if (activeRuns.length > 0) {
    lines.push("Active runs:");
    for (const run of activeRuns.slice(0, 4)) {
      lines.push(`- ${run.title} (${run.status}): ${run.brief}`);
      const last = run.checkpoints.at(-1);
      if (last !== undefined) lines.push(`  Last checkpoint: ${last.summary}`);
    }
  }

  lines.push("</factory_memory>");
  const text = lines.join("\n");
  if (text.length <= BRIEFING_LIMIT) return text;
  return `${text.slice(0, BRIEFING_LIMIT - 24)}\n</factory_memory>`;
}
