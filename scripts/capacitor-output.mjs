import { existsSync } from "node:fs";
import { join } from "node:path";

// Nitro uses .output/public outside Lovable; the sandbox uses dist/client.
export function capacitorClientOutput(root) {
  const candidates = [join(root, ".output", "public"), join(root, "dist", "client")];
  const client = candidates.find((path) => existsSync(join(path, "_shell.html")));
  if (!client) {
    throw new Error(`The build produced no app shell page. Checked: ${candidates.join(", ")}`);
  }
  return client;
}