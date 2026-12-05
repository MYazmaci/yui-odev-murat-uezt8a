import { describe, it, expect } from "vitest";

import { render, screen } from "@testing-library/react";

import { DataTable } from "./DataTable";

import type { Column } from "./DataTable";

interface TestRow {
  id: number;
  name: string;
}

const columns: Column<TestRow>[] = [
  {
    key: "id",
    title: "Numara",
    render: (row) => row.id,
  },
  {
    key: "name",
    title: "Dosya Adı",
    render: (row) => row.name,
  },
];

describe("DataTable", () => {
  it("renders column headers", () => {
    render(
      <DataTable
        caption="Aktarım Kayıtları"
        columns={columns}
        data={[]}
        rowKey={(row) => row.id}
      />,
    );

    expect(
      screen.getByRole("columnheader", {
        name: "Numara",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("columnheader", {
        name: "Dosya Adı",
      }),
    ).toBeInTheDocument();
  });

  it("renders supplied rows", () => {
    render(
      <DataTable
        caption="Aktarım Kayıtları"
        columns={columns}
        data={[
          { id: 1, name: "customers.csv" },
          { id: 2, name: "benchmark.csv" },
        ]}
        rowKey={(row) => row.id}
      />,
    );

    expect(
      screen.getByRole("cell", {
        name: "customers.csv",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("cell", {
        name: "benchmark.csv",
      }),
    ).toBeInTheDocument();

    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("renders a custom empty message", () => {
    render(
      <DataTable
        caption="Aktarım Kayıtları"
        columns={columns}
        data={[]}
        rowKey={(row) => row.id}
        emptyMessage="Henüz aktarım yok."
      />,
    );

    expect(screen.getByText("Henüz aktarım yok.")).toBeInTheDocument();
  });
});
