"use client";

import { CalendarDays, ChevronDown, LoaderCircle, PencilLine } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { usePendingNavigation } from "@/components/navigation-pending";
import { formatDateRange, isValidCustomRange } from "@/lib/period";

/**
 * The recap period chip. It lives in the app shell and applies to every tab:
 * the selection is kept in the URL (?period=, ?from=, ?to=) and carried by nav links.
 */
export function PeriodPicker({ years }: { years: number[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isPending, navigate } = usePendingNavigation();
  const dialog = useRef<HTMLDialogElement>(null);

  const period = searchParams.get("period") ?? "latest";
  const activeFrom = searchParams.get("from");
  const activeTo = searchParams.get("to");
  const customActive = period === "custom" && isValidCustomRange(activeFrom, activeTo);
  const latest = years[0] ?? new Date().getFullYear();
  const value = customActive ? "custom" : period === "all" ? "all" : years.includes(Number(period)) ? period : String(latest);

  const [from, setFrom] = useState(activeFrom ?? `${latest}-01-01`);
  const [to, setTo] = useState(activeTo ?? `${latest}-12-31`);
  const rangeValid = isValidCustomRange(from, to);

  function go(update: (params: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams.toString());
    update(next);
    navigate(`${pathname}?${next.toString()}`);
  }

  function openCustom() {
    setFrom(activeFrom ?? `${latest}-01-01`);
    setTo(activeTo ?? `${latest}-12-31`);
    dialog.current?.showModal();
  }

  return (
    <div className="period-control">
      <label className="period-chip" data-pending={isPending || undefined}>
        {isPending ? <LoaderCircle className="period-spinner" size={17} aria-hidden="true" /> : <CalendarDays size={17} aria-hidden="true" />}
        <span className="sr-only">Recap period</span>
        <select
          value={value}
          disabled={isPending}
          onChange={(event) => {
            const selected = event.target.value;
            if (selected === "custom") {
              openCustom();
              return;
            }
            go((next) => {
              next.set("period", selected);
              next.delete("from");
              next.delete("to");
            });
          }}
        >
          {years.length === 0 && <option value={String(latest)}>{latest}</option>}
          {years.map((year) => <option key={year} value={year}>{year}</option>)}
          <option value="all">All time</option>
          <option value="custom">{customActive ? formatDateRange(activeFrom!, activeTo!) : "Custom dates…"}</option>
        </select>
        <ChevronDown size={15} aria-hidden="true" />
      </label>
      {customActive && (
        <button type="button" className="period-edit" onClick={openCustom} disabled={isPending} aria-label="Edit custom dates">
          <PencilLine size={16} aria-hidden="true" />
        </button>
      )}

      <dialog ref={dialog} className="period-sheet" aria-labelledby="period-sheet-title" onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
        <form
          method="dialog"
          onSubmit={(event) => {
            if (!rangeValid) {
              event.preventDefault();
              return;
            }
            go((next) => {
              next.set("period", "custom");
              next.set("from", from);
              next.set("to", to);
            });
          }}
        >
          <h2 id="period-sheet-title">Custom dates</h2>
          <div className="period-sheet-fields">
            <label>From<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} required /></label>
            <label>To<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} required /></label>
          </div>
          {!rangeValid && from && to && <p className="form-error" role="alert">The start date needs to be on or before the end date.</p>}
          <div className="button-row">
            <button type="button" className="button button-ghost" onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={!rangeValid}>Show this range</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
