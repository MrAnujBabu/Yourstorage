import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
// @ts-expect-error Build tooling is a Node ESM script, not an application module.
import { fixAndroidIcons } from "../../scripts/fix-android-icons.mjs";

const roots: string[] = [];
function fixture(background = "@mipmap/ic_launcher_background") {
  const root = mkdtempSync(join(tmpdir(), "android-icons-"));
  roots.push(root);
  const res = join(root, "android", "app", "src", "main", "res");
  mkdirSync(join(res, "mipmap-anydpi-v26"), { recursive: true });
  for (const name of ["ic_launcher.xml", "ic_launcher_round.xml"]) {
    writeFileSync(join(res, "mipmap-anydpi-v26", name),
      `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="${background}"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>`);
  }
  return { root, res };
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});
describe("Android launcher background resources", () => {
  it.each(["ic_launcher.xml", "ic_launcher_round.xml"])("resolves the missing background in %s without changing the foreground", (name) => {
    const { root, res } = fixture();
    fixAndroidIcons(root);
    const xml = readFileSync(join(res, "mipmap-anydpi-v26", name), "utf8");
    expect(xml).toContain('@color/study_icon_background');
    expect(xml).not.toContain('@mipmap/ic_launcher_background');
    expect(xml).toContain('@mipmap/ic_launcher_foreground');
    expect(readFileSync(join(res, "values", "study_icon_background.xml"), "utf8"))
      .toContain('<color name="study_icon_background">#FFFFFF</color>');
  });
  it("can safely run twice", () => {
    const { root, res } = fixture();
    fixAndroidIcons(root);
    const before = readFileSync(join(res, "mipmap-anydpi-v26", "ic_launcher.xml"), "utf8");
    fixAndroidIcons(root);
    expect(readFileSync(join(res, "mipmap-anydpi-v26", "ic_launcher.xml"), "utf8")).toBe(before);
  });
  it("fails explicitly when generated resource names change", () => {
    const { root } = fixture("@mipmap/unknown_background");
    expect(() => fixAndroidIcons(root)).toThrow("Unexpected adaptive icon background");
  });
});