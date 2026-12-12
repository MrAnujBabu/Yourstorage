import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The built bundle replaces Node's `crypto` with an empty module unless the
// polyfill plugin is told to use GramJS's browser crypto. Without it, Telegram
// sign-in fails with a browser runtime fault outside the editor preview.
describe("build configuration", () => {
  const config = readFileSync(resolve(process.cwd(), "vite.config.ts"), "utf8");

  it("routes crypto to GramJS's browser implementation in built bundles", () => {
    expect(config).toMatch(/include:\s*\[[^\]]*"crypto"[^\]]*\]/);
    expect(config).toMatch(/overrides:\s*\{\s*crypto:\s*"telegram\/crypto\/crypto\.js"\s*\}/);
  });

  it("keeps the crypto alias used by the dev server", () => {
    expect(config).toContain('find: /^crypto$/, replacement: "telegram/crypto/crypto.js"');
  });
});
