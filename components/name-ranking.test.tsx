import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NameRanking } from "@/components/name-ranking";

describe("NameRanking", () => {
  it("lists names by days with the current name marked", () => {
    render(
      <NameRanking
        items={[
          { name: "Kinky Frog", days: 324, stints: 1, lastSet: "2024-08-09", current: false },
          { name: "Now", days: 1, stints: 2, lastSet: "2026-03-11", current: true },
        ]}
      />,
    );
    expect(screen.getByText("324 days")).toBeInTheDocument();
    expect(screen.getByText("1 day")).toBeInTheDocument();
    expect(screen.getByText(/Current name, set Mar 11, 2026/)).toBeInTheDocument();
    expect(screen.getByText(/used 2 times/)).toBeInTheDocument();
  });

  it("puts names past the limit behind Show all", () => {
    const items = Array.from({ length: 12 }, (_, index) => ({ name: `Name ${index}`, days: 20 - index, stints: 1, lastSet: "2026-01-01", current: false }));
    render(<NameRanking items={items} limit={10} />);
    expect(screen.getByText("Show all 12 names")).toBeInTheDocument();
  });

  it("shows an empty state", () => {
    render(<NameRanking items={[]} />);
    expect(screen.getByText("No group names to rank")).toBeInTheDocument();
  });
});
