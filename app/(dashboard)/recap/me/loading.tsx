import { Skeleton } from "@/components/skeleton";

export default function MyRecapLoading() {
  return (
    <div className="page-wrap" aria-busy="true">
      <span className="sr-only" role="status">Loading</span>
      <div className="recap-story" aria-hidden="true">
        <div className="recap-stage recap-stage-loading">
          <div className="recap-progress">{Array.from({ length: 8 }, (_, index) => <span key={index} className="recap-progress-track" />)}</div>
          <div className="recap-slide">
            <div className="recap-slide-body">
              <Skeleton height={14} width="45%" radius={6} style={{ marginBottom: 14 }} />
              <Skeleton height={72} width="80%" radius={14} style={{ marginBottom: 12 }} />
              <Skeleton height={28} width="50%" radius={10} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
