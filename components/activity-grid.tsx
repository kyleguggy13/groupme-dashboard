import type { CSSProperties } from "react";
import { EmptyState } from "@/components/empty-state";
import { fullNumber } from "@/lib/format";
import { levelRanges, type ActivityGrid as ActivityGridData, type ActivityYear } from "@/lib/activity-grid";

const cellDate = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const busiestDate = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

function formatDay(date: string, format: Intl.DateTimeFormat): string {
  return format.format(new Date(`${date}T00:00:00Z`));
}

function messagesLabel(count: number): string {
  return `${fullNumber(count)} ${count === 1 ? "message" : "messages"}`;
}

function YearGrid({ year, subject }: { year: ActivityYear; subject: string }) {
  const heading = `${fullNumber(year.activeDays)} ${year.activeDays === 1 ? "day" : "days"} ${subject} in ${year.year}`;
  const busiest = year.busiestDay ? `Busiest day: ${formatDay(year.busiestDay.date, busiestDate)}, ${messagesLabel(year.busiestDay.messages)}` : null;
  const columns = { "--weeks": year.weeks.length } as CSSProperties;
  return (
    <div className="activity-year">
      <h4>{heading}</h4>
      <div className="activity-weeks" style={columns} role="img" aria-label={busiest ? `${heading}. ${busiest}.` : heading}>
        {year.weeks.flatMap((week, weekIndex) => week.map((cell, dayIndex) => {
          const key = `${weekIndex}-${dayIndex}`;
          if (!cell) return <span key={key} className="activity-cell activity-cell-blank" />;
          return (
            <span
              key={key}
              className={`activity-cell activity-level-${cell.level}${cell.muted ? " activity-cell-muted" : ""}`}
              title={cell.muted ? formatDay(cell.date, cellDate) : `${formatDay(cell.date, cellDate)}: ${messagesLabel(cell.messages)}`}
            />
          );
        }))}
      </div>
      <div className="activity-months" style={columns} aria-hidden="true">
        {year.months.map((month) => (
          <span key={month.short} style={{ gridColumn: `${month.week + 1} / span 4` }}>
            <span className="activity-month-letter">{month.label}</span>
            <span className="activity-month-short">{month.short}</span>
          </span>
        ))}
      </div>
      {busiest && <p className="activity-busiest">{busiest}</p>}
    </div>
  );
}

/**
 * Messages per day as a grid of small squares, one row of weeks per year,
 * shaded by how busy each day was. Needs no client JavaScript.
 */
export function ActivityGrid({ grid, subject = "with messages", title = "Daily activity", limit = 3 }: { grid: ActivityGridData; subject?: string; title?: string; limit?: number }) {
  if (grid.activeDays === 0) return <EmptyState title={title}>No messages in this period.</EmptyState>;
  const ranges = levelRanges(grid.thresholds);
  const shown = grid.years.slice(0, limit);
  const rest = grid.years.slice(limit);
  return (
    <figure className="activity-grid card">
      <div className="activity-grid-head">
        <strong>{title}</strong>
        <div className="activity-legend">
          <span>Less</span>
          {ranges.map((range, level) => <span key={level} className={`activity-cell activity-level-${level}`} title={range} aria-hidden="true" />)}
          <span>More</span>
        </div>
      </div>
      {shown.map((year) => <YearGrid key={year.year} year={year} subject={subject} />)}
      {rest.length > 0 && (
        <details className="activity-more">
          <summary>Show {rest.length} earlier {rest.length === 1 ? "year" : "years"}</summary>
          {rest.map((year) => <YearGrid key={year.year} year={year} subject={subject} />)}
        </details>
      )}
      <figcaption className="sr-only">
        Shades: {ranges.join(", ")}.
      </figcaption>
    </figure>
  );
}
