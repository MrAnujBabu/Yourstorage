
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { encryptSession, decryptSession } from "@/lib/session-vault";

import { TestStudyHub as StudyHub, state, openDialog, signIn } from "./telegram-refresh-fixture";
describe("Telegram login across refresh 3", () => {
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