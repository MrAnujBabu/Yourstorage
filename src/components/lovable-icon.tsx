import file from "@/assets/study-file.png.asset.json";
import upload from "@/assets/study-upload.png.asset.json";
import grid from "@/assets/study-grid.png.asset.json";
import filter from "@/assets/study-filter.png.asset.json";
import library from "@/assets/study-library.png.asset.json";

const assets = { file, upload, grid, filter, library };
export function LovableIcon({
  name,
  className = "",
}: {
  name: keyof typeof assets;
  className?: string;
}) {
  return (
    <img
      src={assets[name].url}
      alt=""
      aria-hidden="true"
      className={`size-4 shrink-0 object-contain brightness-0 dark:invert ${className}`}
    />
  );
}
