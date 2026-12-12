// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { nodePolyfills } from "vite-plugin-node-polyfills";

export default defineConfig({
  vite: {
    plugins: [
      nodePolyfills({
        include: ["buffer", "util", "os", "path", "events", "stream", "assert", "process", "crypto"],
        // The published build ignores the `crypto` alias below and ships an empty
        // module, which breaks Telegram sign-in; route it to GramJS's browser crypto.
        overrides: { crypto: "telegram/crypto/crypto.js" },
        protocolImports: false,
        globals: { Buffer: false, global: false, process: false },
      }),
    ],
    resolve: { alias: [{ find: /^crypto$/, replacement: "telegram/crypto/crypto.js" }] },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
