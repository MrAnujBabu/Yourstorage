import file from "@/assets/study-file.png.asset.json";
import upload from "@/assets/study-upload.png.asset.json";
import grid from "@/assets/study-grid.png.asset.json";
import filter from "@/assets/study-filter.png.asset.json";
import library from "@/assets/study-library.png.asset.json";

import cube from "@/assets/study-cube.png.asset.json";
import people from "@/assets/study-people.png.asset.json";
import settings from "@/assets/study-settings.png.asset.json";
import key from "@/assets/study-key.png.asset.json";
import shield from "@/assets/study-shield.png.asset.json";
import database from "@/assets/study-database.png.asset.json";
import list from "@/assets/study-list.png.asset.json";
import search from "@/assets/study-search.png.asset.json";
import lock from "@/assets/study-lock.png.asset.json";
import globe from "@/assets/study-globe.png.asset.json";
import tray from "@/assets/study-tray.png.asset.json";
import plus from "@/assets/study-plus.png.asset.json";
import books from "@/assets/study-books.png.asset.json";
import storage from "@/assets/study-storage.png.asset.json";
import history from "@/assets/study-history.png.asset.json";

const assets = { file, upload, grid, filter, library, cube, people, settings, key, shield, database, list, search, lock, globe, tray, plus, books, storage, history };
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
      className={`size-4 shrink-0 object-contain brightness-0 dark:brightness-100 ${className}`}
    />
  );
}
