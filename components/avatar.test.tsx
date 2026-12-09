import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar } from "@/components/avatar";

describe("Avatar", () => {
  it("shows initials when the photo fails to load", () => {
    const { container } = render(<Avatar name="Hanna Smith" src="https://i.groupme.com/750x750.jpeg.dead" />);
    const image = container.querySelector("img");
    expect(image).not.toBeNull();
    expect(screen.queryByText("HS")).toBeNull();
    fireEvent.error(image!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("HS")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Hanna Smith" })).toBeTruthy();
  });

  it("shows initials without a photo", () => {
    render(<Avatar name="Kyle Guggenheim" />);
    expect(screen.getByText("KG")).toBeTruthy();
  });
});
