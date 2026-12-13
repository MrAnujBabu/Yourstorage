import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// The asset generator emits a mipmap background reference without creating it.
// Use an explicit Android color for both adaptive launcher variants instead.
export function fixAndroidIcons(root) {
  const res = join(root, "android", "app", "src", "main", "res");
  const icons = ["ic_launcher.xml", "ic_launcher_round.xml"].map((name) => {
    const path = join(res, "mipmap-anydpi-v26", name);
    const xml = readFileSync(path, "utf8");
    if (!xml.includes('@mipmap/ic_launcher_background') && !xml.includes('@color/study_icon_background')) {
      throw new Error(`Unexpected adaptive icon background in ${name}; review generated resources.`);
    }
    return { path, xml: xml.replaceAll("@mipmap/ic_launcher_background", "@color/study_icon_background") };
  });
  mkdirSync(join(res, "values"), { recursive: true });
  writeFileSync(join(res, "values", "study_icon_background.xml"),
    '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="study_icon_background">#FFFFFF</color></resources>\n');
  for (const icon of icons) writeFileSync(icon.path, icon.xml);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  fixAndroidIcons(process.cwd());
  console.log("Verified background resource for normal and round adaptive launcher icons.");
}