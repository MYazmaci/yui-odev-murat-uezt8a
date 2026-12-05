import { describe, it, expect } from "vitest";

import { render, screen } from "@testing-library/react";

import { ProgressBar } from "./ProgressBar";

describe("ProgressBar", () => {
  it("renders a known progress percentage", () => {
    render(
      <ProgressBar percentage={50} processedRows={500} totalRows={1000} />,
    );

    expect(screen.getByText("%50")).toBeInTheDocument();

    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "50");
  });

  it("renders indeterminate progress when total is unknown", () => {
    render(
      <ProgressBar percentage={null} processedRows={500} totalRows={null} />,
    );

    expect(screen.getByText("Hesaplanıyor")).toBeInTheDocument();

    expect(screen.getByRole("progressbar")).not.toHaveAttribute("value");
  });

  it("renders completed progress", () => {
    render(
      <ProgressBar
        percentage={100}
        processedRows={1000}
        totalRows={1000}
        isActive={false}
      />,
    );

    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "100");
  });

  it("clamps progress to a maximum of 100", () => {
    render(
      <ProgressBar percentage={120} processedRows={1000} totalRows={1000} />,
    );

    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "100");
  });

  it("does not display active progress for a stopped import", () => {
    render(
      <ProgressBar
        percentage={null}
        processedRows={500}
        totalRows={null}
        isActive={false}
      />,
    );

    expect(screen.getByText("Belirlenemedi")).toBeInTheDocument();

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
