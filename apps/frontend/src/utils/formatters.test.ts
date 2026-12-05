import { describe, it, expect } from "vitest";

import {
  formatNumber,
  formatBytes,
  formatDate,
  formatDuration,
} from "./formatters";

describe("Formatters", () => {
  it("formats large numbers in Turkish", () => {
    expect(formatNumber(1_110_000)).toBe("1.110.000");
  });

  it("handles unknown numeric values", () => {
    expect(formatNumber(null)).toBe("—");
  });

  it("formats bytes", () => {
    expect(formatBytes(282)).toBe("282 B");
  });

  it("formats kilobytes", () => {
    expect(formatBytes(1024)).toBe("1 KiB");
  });

  it("formats megabytes", () => {
    expect(formatBytes(1024 * 1024)).toBe("1 MiB");
  });

  it("handles invalid file sizes", () => {
    expect(formatBytes(-1)).toBe("—");

    expect(formatBytes("invalid")).toBe("—");
  });

  it("formats millisecond durations", () => {
    expect(formatDuration(50)).toBe("50 ms");
  });

  it("formats second durations", () => {
    expect(formatDuration(1500)).toBe("1,5 sn");
  });

  it("formats minute durations", () => {
    expect(formatDuration(125_000)).toBe("2 dk 5 sn");
  });

  it("handles unknown dates and durations", () => {
    expect(formatDate(null)).toBe("—");

    expect(formatDuration(null)).toBe("—");
  });
});
