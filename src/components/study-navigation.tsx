import { Link } from "@tanstack/react-router";
import { LovableIcon } from "@/components/lovable-icon";
import { StudyGlyph } from "@/components/study-glyph";

const pages = [
  { to: "/", label: "My Library", icon: "books" },
  { to: "/space", label: "My Space", icon: "storage" },
  { to: "/channels", label: "Channels", icon: "people" },
  { to: "/upload", label: "Upload", icon: "upload" },
  { to: "/settings", label: "Settings", icon: "settings" },
] as const;

export function StudyNavigation({ mobile = false }: { mobile?: boolean }) {
  return (
    <nav aria-label={mobile ? "Mobile workspace" : "Workspace"} className={mobile ? "workspace-mobile-nav" : "workspace-nav"}>
      {pages.map((page) => (
        <Link key={page.to} to={page.to} search={(previous) => previous}
          activeOptions={{ exact: true }}
          activeProps={{ className: "is-active", "aria-current": "page" }}>
          <LovableIcon name={page.icon} className={mobile ? "size-5" : "size-[18px]"} />
          {!mobile && <StudyGlyph name="right" className="nav-arrow" />}
          <span>{page.label}</span>
        </Link>
      ))}
    </nav>
  );
}