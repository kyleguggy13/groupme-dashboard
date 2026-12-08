"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compactNumber, fullNumber } from "@/lib/format";
import type { TrendPoint } from "@/lib/types";

export const CHART_HEIGHT = 235;
// Literal values of the --violet, --coral and --line tokens in globals.css: SVG
// presentation attributes don't resolve CSS variables in every browser.
const VIOLET = "#7868e6";
const CORAL = "#ff6b72";
const GRID = "rgba(23, 24, 47, 0.07)";

function TooltipBox({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((item) => <div key={item.name} style={{ color: item.color }}>{item.name}: {fullNumber(item.value)}</div>)}
    </div>
  );
}

/** The recharts drawing itself. Loaded lazily through components/activity-chart.tsx. */
export default function ActivityChartImpl({ data, showFavorites }: { data: TrendPoint[]; showFavorites: boolean }) {
  const gradientId = `message-fill-${useId().replace(/:/g, "")}`;
  return (
    <ResponsiveContainer width="100%" height={CHART_HEIGHT} initialDimension={{ width: 250, height: CHART_HEIGHT }}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={VIOLET} stopOpacity={0.3} />
            <stop offset="95%" stopColor={VIOLET} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="label" axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={12} />
        <YAxis axisLine={false} tickLine={false} tickFormatter={compactNumber} width={40} />
        <Tooltip content={<TooltipBox />} cursor={{ stroke: VIOLET, strokeDasharray: "4 4" }} />
        <Area type="monotone" dataKey="messages" name="Messages" stroke={VIOLET} strokeWidth={3} fill={`url(#${gradientId})`} activeDot={{ r: 5 }} />
        {showFavorites && <Area type="monotone" dataKey="favorites" name="Favorites" stroke={CORAL} strokeWidth={2} fill="transparent" activeDot={{ r: 4 }} />}
      </AreaChart>
    </ResponsiveContainer>
  );
}
