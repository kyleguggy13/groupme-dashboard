import type { LucideIcon } from "lucide-react";

type Tone = "violet" | "coral" | "mint" | "yellow" | "blue";

export function StatCard({ label, value, note, icon: Icon, tone = "violet" }: { label: string; value: string; note?: string; icon: LucideIcon; tone?: Tone }) {
  return (
    <article className={`stat-card tone-${tone}`}>
      <span className="stat-icon" aria-hidden="true"><Icon size={19} /></span>
      <div><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>
    </article>
  );
}
