import { describe, it, expect } from "vitest";

import reducer, {
  setTheme,
  toggleTheme,
  toggleSidebar,
  setSidebarCollapsed,
} from "./ui.slice";

describe("UI Slice", () => {
  it("returns initial state", () => {
    expect(reducer(undefined, { type: "unknown" })).toEqual({
      theme: "light",
      sidebarCollapsed: false,
    });
  });

  it("sets dark theme", () => {
    const state = reducer(undefined, setTheme("dark"));

    expect(state.theme).toBe("dark");
  });

  it("toggles theme in both directions", () => {
    const dark = reducer(undefined, toggleTheme());

    expect(dark.theme).toBe("dark");

    const light = reducer(dark, toggleTheme());

    expect(light.theme).toBe("light");
  });

  it("toggles sidebar visibility", () => {
    const collapsed = reducer(undefined, toggleSidebar());

    expect(collapsed.sidebarCollapsed).toBe(true);

    const expanded = reducer(collapsed, toggleSidebar());

    expect(expanded.sidebarCollapsed).toBe(false);
  });

  it("sets sidebar state explicitly", () => {
    const state = reducer(undefined, setSidebarCollapsed(true));

    expect(state.sidebarCollapsed).toBe(true);
  });
});
