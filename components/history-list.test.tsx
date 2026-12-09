import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HistoryList, historyKind } from "@/components/history-list";

describe("HistoryList", () => {
  it("labels a rename and a description change differently", () => {
    const { container } = render(
      <HistoryList
        events={[
          { id: "e1", date: "2026-03-14", type: "group.name_change", title: "Spring Break Survivors", actor: "Maya" },
          { id: "e2", date: "2025-05-03", type: "group.topic_change", title: "Nobody leaves the chat", actor: "Sam" },
        ]}
      />,
    );
    expect(screen.getByText("Renamed the group")).toBeInTheDocument();
    expect(screen.getByText("Renamed by Maya")).toBeInTheDocument();
    expect(screen.getByText("Changed the description")).toBeInTheDocument();
    expect(screen.getByText("Description changed by Sam")).toBeInTheDocument();
    expect(container.querySelector(".history-item-name")).toHaveTextContent("Spring Break Survivors");
    expect(container.querySelector(".history-item-description")).toHaveTextContent("Nobody leaves the chat");
  });

  it("says when a description was cleared", () => {
    render(<HistoryList events={[{ id: "e3", date: "2025-01-01", type: "group.topic_change", title: "" }]} />);
    expect(screen.getByText("Description cleared")).toBeInTheDocument();
  });

  it("names both kinds in the empty state", () => {
    render(<HistoryList events={[]} />);
    expect(screen.getByText("No name or description changes")).toBeInTheDocument();
  });

  it("maps GroupMe event types to kinds", () => {
    expect(historyKind("group.name_change")).toBe("name");
    expect(historyKind("group.topic_change")).toBe("description");
    expect(historyKind("group.avatar_change")).toBe("other");
  });
});
