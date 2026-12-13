import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudySpaceHeading } from "@/components/study-space-heading";

beforeEach(() => window.localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function Example() {
  return <><StudySpaceHeading><h1>My Space</h1><button>New folder</button></StudySpaceHeading>
    <input aria-label="Search My Space" defaultValue="Biology" /><div>Existing PDF</div></>;
}

describe("My Space heading visibility", () => {
  it("hides only the heading/actions and leaves a working show control and search intact", () => {
    render(<Example />);
    expect(screen.getByRole("heading", { name: "My Space" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Hide My Space header" }));
    expect(screen.queryByRole("heading", { name: "My Space" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New folder" })).not.toBeInTheDocument();
    expect(screen.getByText("Existing PDF")).toBeVisible();
    expect(screen.getByLabelText("Search My Space")).toHaveValue("Biology");
    fireEvent.click(screen.getByRole("button", { name: "Show My Space header" }));
    expect(screen.getByRole("heading", { name: "My Space" })).toBeVisible();
    expect(screen.getByRole("button", { name: "New folder" })).toBeVisible();
  });

  it("remembers both choices across remounts without changing the Collection preference", () => {
    window.localStorage.setItem("study-library-collection-expanded", "false");
    const first = render(<Example />);
    fireEvent.click(screen.getByRole("button", { name: "Hide My Space header" }));
    first.unmount();
    const second = render(<Example />);
    expect(screen.getByRole("button", { name: "Show My Space header" })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "Show My Space header" }));
    second.unmount();
    render(<Example />);
    expect(screen.getByRole("button", { name: "Hide My Space header" })).toHaveAttribute("aria-expanded", "true");
    expect(window.localStorage.getItem("study-library-collection-expanded")).toBe("false");
  });

  it("continues to toggle if local preference storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    render(<Example />);
    fireEvent.click(screen.getByRole("button", { name: "Hide My Space header" }));
    expect(screen.getByRole("button", { name: "Show My Space header" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Show My Space header" }));
    expect(screen.getByRole("heading", { name: "My Space" })).toBeVisible();
  });
});