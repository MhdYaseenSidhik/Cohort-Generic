import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ThemeToggle, nextMode } from "./ThemeToggle";

function os(dark: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: dark && q.includes("dark"), media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }));
}
beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute("data-theme"); });
afterEach(() => vi.unstubAllGlobals());

describe("theme toggle", () => {
  it("the first click from System always changes what is shown", () => {
    expect(nextMode("system", false)).toBe("dark");
    expect(nextMode("system", true)).toBe("light");
  });
  it("then visits the other theme and returns to System", () => {
    expect(nextMode("dark", false)).toBe("light");
    expect(nextMode("light", false)).toBe("system");
    expect(nextMode("light", true)).toBe("dark");
    expect(nextMode("dark", true)).toBe("system");
  });
  it("a light system: first click applies dark", () => {
    os(false);
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole("button"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });
  it("a dark system: first click applies light", () => {
    os(true);
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole("button"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });
});
