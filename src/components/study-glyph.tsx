import type { SVGProps } from "react";

export type StudyGlyphName =
  | "dots"
  | "right"
  | "back"
  | "down"
  | "left"
  | "share"
  | "shield"
  | "close"
  | "telegram";

/** Small SVG tracings of the navigation and connection marks supplied by the user. */
export function StudyGlyph({
  name,
  className = "",
  ...props
}: SVGProps<SVGSVGElement> & { name: StudyGlyphName }) {
  const common = {
    viewBox: "0 0 512 512",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 42,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: `size-4 shrink-0 ${className}`,
    "aria-hidden": true as const,
    focusable: false,
    ...props,
  };

  switch (name) {
    case "dots":
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <circle cx="106" cy="256" r="38" />
          <circle cx="256" cy="256" r="38" />
          <circle cx="406" cy="256" r="38" />
        </svg>
      );
    case "right":
      return <svg {...common}><path d="m212 147 109 109-109 109" /></svg>;
    case "back":
      return <svg {...common}><path d="M427 385v-76c0-61-47-107-107-107H105m66-59-66 59 66 59" /></svg>;
    case "down":
      return <svg {...common}><path d="m148 216 108 108 108-108" /></svg>;
    case "left":
      return <svg {...common}><path d="m300 148-108 108 108 108" /></svg>;
    case "share":
      return (
        <svg {...common} strokeWidth="38">
          <circle cx="150" cy="150" r="60" />
          <circle cx="362" cy="150" r="60" />
          <circle cx="150" cy="362" r="60" />
          <path d="M362 210v88c0 36-28 64-64 64h-88" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common} strokeWidth="34">
          <path d="m256 69 143 53c13 5 21 17 21 31v108c0 83-70 151-164 184-94-33-164-101-164-184V153c0-14 8-26 21-31l143-53Z" />
        </svg>
      );
    case "close":
      return <svg {...common}><path d="m151 151 210 210m0-210L151 361" /></svg>;
    case "telegram":
      return (
        <svg {...common} strokeWidth="38">
          <circle cx="150" cy="362" r="60" />
          <circle cx="362" cy="150" r="60" />
          <path d="M150 302V85m60 277h27c69 0 125-56 125-125v-27" />
        </svg>
      );
  }
}