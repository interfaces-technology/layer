import type { ServerProvider } from "@t3tools/contracts/server";
import { mSource, msg, type M } from "gt-i18n";

import { isProviderCheckPending } from "./state/providerInstanceDisplay.ts";
import { canUpdateProvider, providerVersionState } from "./providerUpdate.ts";

export type SimpleAgentStatus =
  | "ready"
  | "needs-sign-in"
  | "update-available"
  | "needs-attention"
  | "connect"
  | "checking"
  | "off";

export type SimpleAgentAction = "connect" | "sign-in" | "update" | "repair" | null;

export interface SimpleAgentPresentation {
  readonly status: SimpleAgentStatus;
  readonly label: string;
  readonly action: SimpleAgentAction;
  readonly actionLabel: string | null;
}

/** Everyday status and the one button a person should press for an agent. */
export function simpleAgentPresentation(
  provider: ServerProvider | undefined,
  enabled: boolean,
  resolve: M = mSource,
): SimpleAgentPresentation {
  if (!provider || isProviderCheckPending(provider)) {
    return {
      status: "checking",
      label: resolve(msg("Checking…")),
      action: null,
      actionLabel: null,
    };
  }
  if (!enabled || !provider.enabled || provider.status === "disabled") {
    return {
      status: "off",
      label: resolve(msg({ context: "agent status" })`Off`),
      action: null,
      actionLabel: null,
    };
  }
  if (!provider.installed) {
    return {
      status: "connect",
      label: resolve(msg("Not connected")),
      action: "connect",
      actionLabel: resolve(msg({ context: "verb, connects an agent" })`Connect`),
    };
  }
  if (provider.auth.status === "unauthenticated") {
    return {
      status: "needs-sign-in",
      label: resolve(msg("Needs sign-in")),
      action: "sign-in",
      actionLabel: resolve(msg({ context: "verb, signs in to an agent" })`Sign in`),
    };
  }
  const version = providerVersionState(provider, { enabled: true, dispatching: false }, resolve);
  if (version.isReinstall || canUpdateProvider(provider)) {
    return {
      status: version.isReinstall ? "needs-attention" : "update-available",
      label: version.isReinstall
        ? resolve(msg("Needs attention"))
        : resolve(msg("Update available")),
      action: version.isReinstall ? "repair" : "update",
      actionLabel: version.isReinstall
        ? resolve(msg({ context: "verb, repairs an agent" })`Repair`)
        : resolve(msg({ context: "verb, updates an agent" })`Update`),
    };
  }
  if (provider.status === "error" || provider.status === "warning") {
    return {
      status: "needs-attention",
      label: resolve(msg("Needs attention")),
      action: "repair",
      actionLabel: resolve(msg({ context: "verb, repairs an agent" })`Repair`),
    };
  }
  return {
    status: "ready",
    label: resolve(msg({ context: "agent status" })`Ready`),
    action: null,
    actionLabel: null,
  };
}

const AGENT_STATUS_RANK: Record<SimpleAgentStatus, number> = {
  "needs-attention": 6,
  "needs-sign-in": 5,
  "update-available": 4,
  connect: 3,
  checking: 2,
  off: 1,
  ready: 0,
};

/** The status a person should notice first across an agent's computers. */
export function simpleProviderAccountNote(
  cells: ReadonlyArray<{ readonly provider: ServerProvider | undefined }>,
  resolve: M = mSource,
): {
  readonly tone: "danger" | "warning" | "muted";
  readonly text: string;
  readonly actionLabel: string | null;
} | null {
  if (cells.length === 0) return null;
  let worst = simpleAgentPresentation(
    cells[0]?.provider,
    cells[0]?.provider?.enabled !== false,
    resolve,
  );
  for (const cell of cells.slice(1)) {
    const next = simpleAgentPresentation(cell.provider, cell.provider?.enabled !== false, resolve);
    if (AGENT_STATUS_RANK[next.status] > AGENT_STATUS_RANK[worst.status]) worst = next;
  }
  const tone =
    worst.status === "needs-attention"
      ? "danger"
      : worst.status === "needs-sign-in" ||
          worst.status === "update-available" ||
          worst.status === "connect"
        ? "warning"
        : "muted";
  return { tone, text: worst.label, actionLabel: worst.actionLabel };
}

export type SimpleComputerAction = "connect" | "update" | "repair" | null;

export interface SimpleComputerPresentation {
  readonly label: string;
  readonly action: SimpleComputerAction;
  readonly actionLabel: string | null;
}

/** Everyday status and the one button for a saved computer. */
export function simpleComputerPresentation(
  input: {
    readonly enabled: boolean;
    readonly phase: string;
    readonly updateAvailable: boolean;
  },
  resolve: M = mSource,
): SimpleComputerPresentation {
  if (!input.enabled && input.phase !== "unsupported") {
    return {
      label: resolve(msg({ context: "computer status" })`Off`),
      action: null,
      actionLabel: null,
    };
  }
  if (input.updateAvailable) {
    return {
      label: resolve(msg("Update available")),
      action: "update",
      actionLabel: resolve(msg({ context: "verb, updates a computer" })`Update`),
    };
  }
  if (input.phase === "connected") {
    return {
      label: resolve(msg({ context: "computer status" })`Ready`),
      action: null,
      actionLabel: null,
    };
  }
  if (input.phase === "connecting" || input.phase === "reconnecting") {
    return {
      label: resolve(msg("Checking…")),
      action: null,
      actionLabel: null,
    };
  }
  if (input.phase === "available") {
    return {
      label: resolve(msg("Not connected")),
      action: "connect",
      actionLabel: resolve(msg({ context: "verb, connects a computer" })`Connect`),
    };
  }
  return {
    label: resolve(msg("Needs attention")),
    action: "repair",
    actionLabel: resolve(msg({ context: "verb, repairs a computer" })`Repair`),
  };
}
