// Builds the pages that go inside the Android APK into dist/capacitor.
// vite.config.ts stays the single source of build settings and is never edited:
// a temporary copy turns on the single-page shell, then is deleted.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { capacitorClientOutput } from "./capacitor-output.mjs";

const root = process.cwd();
const anchor = 'server: { entry: "server" },';
const source = readFileSync(join(root, "vite.config.ts"), "utf8");
if (!source.includes(anchor)) {
  throw new Error("vite.config.ts no longer contains the server entry line this script extends.");
}
const temporary = join(root, "vite.capacitor.generated.config.ts");
// Each build must choose only fresh output, never an old sandbox shell.
for (const path of [join(root, "dist", "client"), join(root, ".output", "public")]) {
  rmSync(path, { recursive: true, force: true });
}
writeFileSync(temporary, source.replace(anchor, `${anchor} spa: { enabled: true },`));
try {
  const build = spawnSync("bunx", ["vite", "build", "--config", temporary], { cwd: root, stdio: "inherit" });
  if (build.status !== 0) throw new Error("The web build for the Android app failed.");
} finally {
  rmSync(temporary, { force: true });
}

const client = capacitorClientOutput(root);
const out = join(root, "dist", "capacitor");
console.log(`Packaging Android app shell from ${client}`);
rmSync(out, { recursive: true, force: true });
cpSync(client, out, { recursive: true });
renameSync(join(out, "_shell.html"), join(out, "index.html"));
// Website-only files: the APK serves packaged pages and never registers the offline worker.
for (const name of readdirSync(out)) {
  if (name === "sw.js" || name.startsWith("workbox-") || name === "_headers" || name === "robots.txt" || name === ".well-known") {
    rmSync(join(out, name), { recursive: true, force: true });
  }
}

// Icons are hosted with the website; the APK needs its own copies at the same paths.
const pointers = join(root, "src", "assets");
let icons = 0;
for (const name of readdirSync(pointers).filter((file) => file.endsWith(".asset.json"))) {
  const pointer = JSON.parse(readFileSync(join(pointers, name), "utf8"));
  const copy = join(root, "capacitor", "icons", pointer.original_filename);
  if (!existsSync(copy)) throw new Error(`capacitor/icons is missing ${pointer.original_filename}; add the icon file there.`);
  const target = join(out, ...String(pointer.url).split("/").filter(Boolean));
  mkdirSync(join(target, ".."), { recursive: true });
  cpSync(copy, target);
  icons += 1;
}
console.log(`Android web bundle ready in dist/capacitor (${icons} icons packaged).`);
