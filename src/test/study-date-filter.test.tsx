import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyDateFilter } from "@/components/study-date-filter";

afterEach(cleanup);

describe("Calendar date selection", () => {
  it("selects a specific calendar day as equal local date bounds", () => {
    const onBounds = vi.fn();
    render(<StudyDateFilter period="custom" after="2026-12-12" before="2026-12-12" onBounds={onBounds} onPeriod={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Sunday, December 13th, 2026/ }));
    expect(onBounds).toHaveBeenLastCalledWith("2026-12-13", "2026-12-13");
  });

  it("extends a range from December 2 through December 13", () => {
    const onBounds = vi.fn();
    render(<StudyDateFilter period="custom" after="2026-12-02" before="" onBounds={onBounds} onPeriod={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Sunday, December 13th, 2026/ }));
    expect(onBounds).toHaveBeenLastCalledWith("2026-12-02", "2026-12-13");
  });

  it("can edit the range end even when both dates initially match", () => {
    const onBounds = vi.fn();
    render(<StudyDateFilter period="custom" after="2026-12-02" before="2026-12-02" onBounds={onBounds} onPeriod={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Date selection mode"), { target: { value: "range" } });
    fireEvent.change(screen.getByLabelText("Quick to date"), { target: { value: "2026-12-13" } });
    expect(onBounds).toHaveBeenLastCalledWith("2026-12-02", "2026-12-13");
  });
});