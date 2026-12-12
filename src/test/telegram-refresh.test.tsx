import { webcrypto } from "node:crypto";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encryptSession, decryptSession, type SessionVault } from "@/lib/session-vault";

// These tests isolate login storage; navigation is exercised separately in the browser.
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useSearch: () => ({ q: "", sort: "custom", page: 1, kind: "all", source: "all", range: "all", after: "", before: "" }),
  useNavigate: () => () => Promise.resolve(),
}));

const state = vi.hoisted(() => ({
  vault: null as SessionVault | null,
  login: vi.fn(),
  restore: vi.fn(),
  disconnect: vi.fn(),
  save: vi.fn(),
}));
vi.mock("@/lib/local-pdf-store", async (original) => ({
  ...(await original<typeof import("@/lib/local-pdf-store")>()),
  loadStudyCatalog: async () => ({ version: 1, folders: [], items: [], channels: [] }),
  loadLibrary: async () => ({ files: [], folders: [] }),
  loadTelegramVault: async () => state.vault,
  saveTelegramVault: async (vault: SessionVault | null) => {
    await state.save(vault);
    state.vault = vault;
  },
  saveStudyCatalog: async () => undefined,
}));
vi.mock("@/lib/browser-runtime", () => ({ prepareTelegramBrowser() {} }));
vi.mock("@/lib/telegram-bridge", () => ({
  TelegramBridge: class {
    constructor(
      private apiId: number,
      private apiHash: string,
      private session = "test-session",
    ) {}
    login = state.login;
    restore = state.restore;
    disconnect = state.disconnect;
    async destinations() {
      return [{ id: "me", name: "Saved Messages" }];
    }
    encryptedSession(passphrase: string) {
      return encryptSession(
        { apiId: this.apiId, apiHash: this.apiHash, session: this.session },
        passphrase,
      );
    }
  },
}));
vi.mock("@/components/study-viewer", () => ({ StudyViewer: () => null }));
vi.mock("@/components/pdf-receiver", () => ({ PdfReceiver: () => null }));
import { StudyHub } from "@/components/study-hub";

async function openDialog(name: "Connect Telegram" | "Unlock Telegram") {
  fireEvent.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog");
}

async function signIn() {
  render(<StudyHub />);
  const dialog = await openDialog("Connect Telegram");
  fireEvent.change(within(dialog).getByLabelText("Telegram API ID"), {
    target: { value: "12345" },
  });
  fireEvent.change(within(dialog).getByLabelText("Telegram API Hash"), {
    target: { value: "a".repeat(32) },
  });
  fireEvent.change(within(dialog).getByLabelText("Telegram phone number"), {
    target: { value: "+15555550123" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Connect" }));
  await screen.findByRole("button", { name: "Telegram connected" });
  fireEvent.click(screen.getByRole("button", { name: "Telegram connected" }));
}

describe("Telegram login across refresh", () => {
  beforeEach(() => {
    state.vault = null;
    vi.clearAllMocks();
    vi.stubGlobal("crypto", webcrypto);
    vi.stubGlobal("isSecureContext", true);
    state.login.mockResolvedValue(undefined);
    state.restore.mockResolvedValue(undefined);
    state.disconnect.mockResolvedValue(undefined);
    state.save.mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("keeps the Telegram dialog closed on load until the user asks for it", async () => {
    state.vault = await encryptSession(
      { apiId: 12345, apiHash: "a".repeat(32), session: "test-session" },
      "test-refresh-passphrase",
    );
    render(<StudyHub />);
    const button = await screen.findByRole("button", { name: "Unlock Telegram" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(state.restore).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("saves an existing login encrypted and restores after refresh without a second sign-in", async () => {
    await signIn();
    fireEvent.change(screen.getByLabelText("Save login passphrase"), {
      target: { value: "test-refresh-passphrase" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save login for refresh" }));
    await waitFor(() => expect(state.vault).not.toBeNull());
    const saved = state.vault;
    if (!saved) throw new Error("Missing encrypted vault");
    expect(JSON.stringify(saved)).not.toContain("test-refresh-passphrase");
    expect(JSON.stringify(saved)).not.toContain("test-session");
    expect(await decryptSession(saved, "test-refresh-passphrase")).toEqual({
      apiId: 12345,
      apiHash: "a".repeat(32),
      session: "test-session",
    });
    cleanup();
    render(<StudyHub />);
    const dialog = await openDialog("Unlock Telegram");
    expect(state.restore).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText("Unlock passphrase"), {
      target: { value: "test-refresh-passphrase" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Unlock" }));
    await screen.findByRole("button", { name: "Telegram connected" });
    expect(state.restore).toHaveBeenCalledOnce();
    expect(state.login).toHaveBeenCalledOnce();
  });

  it("cancels a stalled sign-in and restores an enabled Connect button", async () => {
    state.login.mockImplementation(() => new Promise<void>(() => {}));
    render(<StudyHub />);
    const dialog = await openDialog("Connect Telegram");
    fireEvent.change(within(dialog).getByLabelText("Telegram API ID"), {
      target: { value: "12345" },
    });
    fireEvent.change(within(dialog).getByLabelText("Telegram API Hash"), {
      target: { value: "a".repeat(32) },
    });
    fireEvent.change(within(dialog).getByLabelText("Telegram phone number"), {
      target: { value: "+15555550123" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Connect" }));
    expect(await within(dialog).findByRole("button", { name: "Connecting…" })).toBeDisabled();
    fireEvent.click(await within(dialog).findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(state.disconnect).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Connect Telegram" }));
    const reopened = await screen.findByRole("dialog");
    expect(within(reopened).getByRole("button", { name: "Connect" })).toBeEnabled();
  });

  it("does not disconnect the current account if encrypted storage fails", async () => {
    await signIn();
    state.save.mockRejectedValue(new Error("storage unavailable"));
    fireEvent.change(screen.getByLabelText("Save login passphrase"), {
      target: { value: "test-refresh-passphrase" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save login for refresh" }));
    await waitFor(() => expect(state.save).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByLabelText("Save login passphrase")).toHaveValue(""));
    expect(state.disconnect).not.toHaveBeenCalled();
    expect(state.vault).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Telegram connected" })).toBeEnabled();
  });

  it("never restores with the wrong passphrase", async () => {
    state.vault = await encryptSession(
      { apiId: 12345, apiHash: "a".repeat(32), session: "test-session" },
      "test-refresh-passphrase",
    );
    render(<StudyHub />);
    const dialog = await openDialog("Unlock Telegram");
    fireEvent.change(within(dialog).getByLabelText("Unlock passphrase"), {
      target: { value: "incorrect-passphrase" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Unlock" }));
    await waitFor(() => expect(within(dialog).getByLabelText("Unlock passphrase")).toHaveValue(""));
    expect(state.restore).not.toHaveBeenCalled();
    expect(state.login).not.toHaveBeenCalled();
    expect(state.vault).not.toBeNull();
  });
});
