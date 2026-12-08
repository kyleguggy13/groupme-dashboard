import type { CSSProperties, ReactNode } from "react";

export function Skeleton({ height, width, radius = 18, style }: { height: number; width?: string; radius?: number; style?: CSSProperties }) {
  return <div className="skeleton" style={{ height, width, borderRadius: radius, ...style }} />;
}

/** Wraps a route's loading placeholder: hidden from assistive tech, announced as loading. */
export function LoadingPage({ children }: { children: ReactNode }) {
  return (
    <div className="page-wrap" aria-busy="true">
      <span className="sr-only" role="status">Loading</span>
      <div aria-hidden="true">
        <Skeleton height={14} width="22%" radius={6} style={{ marginBottom: 10 }} />
        <Skeleton height={44} width="55%" radius={12} style={{ marginBottom: 22 }} />
        {children}
      </div>
    </div>
  );
}

export function ListSkeleton({ rows, height = 72 }: { rows: number; height?: number }) {
  return <div className="skeleton-list">{Array.from({ length: rows }, (_, index) => <Skeleton key={index} height={height} radius={20} />)}</div>;
}
