import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
// @ts-expect-error Build tooling is a Node ESM script, not an application module.
import { capacitorClientOutput } from "../../scripts/capacitor-output.mjs";

const roots: string[] = [];
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "capacitor-output-"));
  roots.push(root);
  return root;
}
function shell(root: string, ...parts: string[]) {
  const path = join(root, ...parts);
  mkdirSync(path, { recursive: true });
  writeFileSync(join(path, "_shell.html"), "<!doctype html>");
  return path;
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});
describe("Capacitor app shell output", () => {
  it("packages the standard GitHub Nitro output even when dist/client exists without a shell", () => {
    const root = fixture();
    mkdirSync(join(root, "dist", "client"), { recursive: true });
    const output = shell(root, ".output", "public");
    expect(capacitorClientOutput(root)).toBe(output);
  });
  it("packages the Lovable sandbox output", () => {
    const root = fixture();
    const output = shell(root, "dist", "client");
    expect(capacitorClientOutput(root)).toBe(output);
  });
  it("rejects output without the SPA shell instead of packaging a website index", () => {
    const root = fixture();
    const output = join(root, ".output", "public");
    mkdirSync(output, { recursive: true });
    writeFileSync(join(output, "index.html"), "Website, not an app shell");
    expect(() => capacitorClientOutput(root)).toThrow("The build produced no app shell page");
  });
});