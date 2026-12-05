import { describe, it, expect } from "vitest";

import { render, screen, within } from "@testing-library/react";

import { StatisticsCards } from "./StatisticsCards";

describe("StatisticsCards", () => {
  it("renders all six statistics cards", () => {
    render(
      <StatisticsCards
        statistics={{
          totalImports: 3,
          activeImports: 0,
          processedRows: 6,
          successRows: 2,
          errorRows: 0,
          duplicateRows: 4,
        }}
      />,
    );

    expect(screen.getAllByRole("article")).toHaveLength(6);
  });

  it("formats high volume statistics correctly", () => {
    render(
      <StatisticsCards
        statistics={{
          totalImports: 3,
          activeImports: 0,
          processedRows: 1_110_000,
          successRows: 1_110_000,
          errorRows: 0,
          duplicateRows: 0,
        }}
      />,
    );

    const processedCard = screen
      .getAllByRole("article")
      .find((card) => within(card).queryByText("İşlenen Kayıt"));

    expect(processedCard).toBeDefined();

    expect(within(processedCard!).getByText("1.110.000")).toBeInTheDocument();
  });
});
