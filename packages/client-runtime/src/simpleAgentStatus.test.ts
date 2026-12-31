import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import { describe, expect, it } from "vite-plus/test";

import {
  simpleAgentPresentation,
  simpleComputerPresentation,
  simpleProviderAccountNote,
} from "./simpleAgentStatus.ts";

const provider: ServerProvider = {
  instanceId: ProviderInstanceId.make("codex"),
  driver: ProviderDriverKind.make("codex"),
  enabled: true,
  installed: true,
  version: "1.0.0",
  status: "ready",
  auth: { status: "authenticated", label: "ChatGPT" },
  checkedAt: "2026-08-23T00:00:00.000Z",
  models: [],
  slashCommands: [],
  skills: [],
};

describe("simpleAgentPresentation", () => {
  it("asks to connect when the agent is missing", () => {
    expect(simpleAgentPresentation({ ...provider, installed: false }, true)).toMatchObject({
      status: "connect",
      action: "connect",
      label: "Not connected",
    });
  });

  it("asks to sign in when the agent is installed but signed out", () => {
    expect(
      simpleAgentPresentation({ ...provider, auth: { status: "unauthenticated" } }, true),
    ).toMatchObject({
      status: "needs-sign-in",
      action: "sign-in",
    });
  });

  it("shows ready when the agent can work", () => {
    expect(simpleAgentPresentation(provider, true)).toMatchObject({
      status: "ready",
      action: null,
      label: "Ready",
    });
  });

  it("reports the agent status that needs a person first", () => {
    expect(
      simpleProviderAccountNote([
        { provider },
        { provider: { ...provider, auth: { status: "unauthenticated" } } },
      ]),
    ).toMatchObject({ text: "Needs sign-in", actionLabel: "Sign in" });
  });

  it("asks to update a connected computer that is behind", () => {
    expect(
      simpleComputerPresentation({ enabled: true, phase: "connected", updateAvailable: true }),
    ).toMatchObject({ label: "Update available", action: "update", actionLabel: "Update" });
  });
});
