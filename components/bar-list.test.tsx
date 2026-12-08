import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BarList } from "@/components/bar-list";

describe("BarList", () => {
  it("renders rows with bars proportional to the largest value", () => {
    const { container } = render(<BarList title="Reaction mix" items={[{ label: "❤️", value: 200 }, { label: "😂", value: 50 }]} />);
    expect(screen.getByRole("heading", { name: "Reaction mix" })).toBeInTheDocument();
    expect(screen.getByText("200")).toBeInTheDocument();
    const bars = container.querySelectorAll<HTMLElement>(".bar-list-track > span");
    expect(bars[0].style.width).toBe("100%");
    expect(bars[1].style.width).toBe("25%");
  });

  it("shows an empty state when there is nothing to list", () => {
    render(<BarList title="Reaction mix" items={[]} emptyText="No reactions in this period." />);
    expect(screen.getByText("No reactions in this period.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
