import { useEffect, useState } from "react";
import { format, isValid, parseISO } from "date-fns";
import { Calendar } from "@/components/ui/calendar";

function calendarDate(value: string) {
  const date = parseISO(value);
  return isValid(date) ? date : undefined;
}

const field = "mt-1 h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm";

export function StudyDateFilter({ period, after, before, onPeriod, onBounds }: {
  period: string;
  after: string;
  before: string;
  onPeriod: (value: string) => void;
  onBounds: (after: string, before: string) => void;
}) {
  const [mode, setMode] = useState<"single" | "range">(after && after === before ? "single" : "range");
  const [today, setToday] = useState<Date | undefined>(undefined);
  useEffect(() => { setToday(new Date()); }, []);
  const from = calendarDate(after);
  const to = calendarDate(before);
  const single = period === "custom" && after === before ? from : undefined;
  const month = from ?? today;
  const calendarProps = {
    captionLayout: "dropdown" as const,
    ...(month ? { defaultMonth: month } : {}),
    weekStartsOn: 0 as const,
    className: "mx-auto",
    formatters: { formatWeekdayName: (date: Date) => format(date, "EEE") },
  };

  return <>
    <label className="block text-xs font-medium">Date range
      <select aria-label="Quick date range" className={field} value={period} onChange={(event) => onPeriod(event.target.value)}>
        <option value="all">All time</option><option value="today">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="month">This month</option><option value="custom">Custom dates</option>
      </select>
    </label>
    <label className="block text-xs font-medium">Select dates
      <select aria-label="Date selection mode" className={field} value={mode} onChange={(event) => setMode(event.target.value === "range" ? "range" : "single")}>
        <option value="single">Specific date</option><option value="range">Date range · From–To</option>
      </select>
    </label>
    {mode === "single" ? <>
      <label className="block text-xs">Jump to date<input aria-label="Jump to date" type="date" className={field} value={single ? after : ""} onChange={(event) => onBounds(event.target.value, event.target.value)} /></label>
      <Calendar {...calendarProps} mode="single" selected={single} onSelect={(date) => { const value = date ? format(date, "yyyy-MM-dd") : ""; onBounds(value, value); }} />
    </> : <>
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 text-xs">From date<input aria-label="Quick from date" type="date" className={field} value={after} max={before || undefined} onChange={(event) => onBounds(event.target.value, before)} /></label>
        <label className="min-w-0 text-xs">To date<input aria-label="Quick to date" type="date" className={field} value={before} min={after || undefined} onChange={(event) => onBounds(after, event.target.value)} /></label>
      </div>
      <Calendar {...calendarProps} mode="range" selected={from ? { from, to } : undefined} onSelect={(range) => onBounds(range?.from ? format(range.from, "yyyy-MM-dd") : "", range?.to ? format(range.to, "yyyy-MM-dd") : "")} />
    </>}
  </>;
}