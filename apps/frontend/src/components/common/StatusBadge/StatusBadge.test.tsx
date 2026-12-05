import { describe, it, expect } from "vitest";

import { render, screen } from "@testing-library/react";

import type { ImportStatus } from "../../../types/import.types";

import { StatusBadge } from "./StatusBadge";

const cases: [ImportStatus, string][] = [
  ["pending", "Bekliyor"],
  ["processing", "İşleniyor"],
  ["completed", "Tamamlandı"],
  ["failed", "Başarısız"],
  ["partially_completed", "Kısmen Tamamlandı"],
];

describe("StatusBadge", () => {
  it.each(cases)("renders %s as %s", (status, label) => {
    render(<StatusBadge status={status} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
