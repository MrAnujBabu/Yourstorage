// The only service-worker registrar. Never registers in dev, iframes or Lovable previews.
import { isNativeApp } from "@/lib/native-file-open";

const SW = "/sw.js";
const PREVIEW = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_HOSTS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];

export function isOfflineWorkerAllowed(host: string, search: string, prod: boolean, framed: boolean): boolean {
  const h = host.toLowerCase();
  const label = h.split(".")[0] ?? "";
  const lovable = LOVABLE_HOSTS.some((d) => h.endsWith(d));
  if (!prod || framed || new URLSearchParams(search).get("sw") === "off") return false;
  if (lovable && (PREVIEW.test(label) || /^project--.+-dev$/.test(label))) return false;
  if (/(^|\.)lovableproject(-dev)?\.com$/.test(h) || /(^|\.)beta\.lovable\.dev$/.test(h)) return false;
  return true;
}

async function unregisterAppWorkers(): Promise<void> {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    regs.filter((r) => r.active?.scriptURL.endsWith(SW) || r.installing?.scriptURL.endsWith(SW) || r.waiting?.scriptURL.endsWith(SW)).map((r) => r.unregister()),
  );
}

export async function registerOfflineWorker(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  // The Android app carries its pages inside the APK; it needs no offline worker.
  if (isNativeApp()) return;
  let framed = true;
  try { framed = window.self !== window.top; } catch { framed = true; }
  try {
    if (!isOfflineWorkerAllowed(location.hostname, location.search, import.meta.env.PROD, framed)) {
      await unregisterAppWorkers();
      return;
    }
    const registration = await navigator.serviceWorker.register(SW, { scope: "/" });
    try {
      const cache = await caches.open(`workbox-runtime-${registration.scope}`);
      if (!(await cache.match(location.pathname))) await cache.add(location.pathname);
    } catch { /* first-page caching is best effort */ }
  } catch { /* offline support is optional */ }
}
