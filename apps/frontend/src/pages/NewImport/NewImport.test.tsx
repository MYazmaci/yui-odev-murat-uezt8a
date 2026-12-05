import { beforeEach, describe, it, expect, vi } from "vitest";

import { fireEvent, render, screen } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { MemoryRouter, Route, Routes } from "react-router-dom";

import { NewImport } from "./NewImport";

const mocks = vi.hoisted(() => ({
  uploadCsv: vi.fn(),
  reset: vi.fn(),
}));

vi.mock("../../features/imports/imports.api", () => ({
  useUploadCsvMutation: () => [
    mocks.uploadCsv,
    {
      isLoading: false,
      error: undefined,
      reset: mocks.reset,
    },
  ],
}));

const JOB_ID = "723b089e-b0e8-4b9b-b166-90b576b63f71";

// Test için yönlendirme destekli yükleme ekranı oluşturur.
function renderPage() {
  const result = render(
    <MemoryRouter initialEntries={["/imports/new"]}>
      <Routes>
        <Route path="/imports/new" element={<NewImport />} />

        <Route
          path={`/imports/${JOB_ID}`}
          element={<h1>Aktarım oluşturuldu</h1>}
        />
      </Routes>
    </MemoryRouter>,
  );

  const input = result.container.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;

  return {
    input,
    ...result,
  };
}

// Test amacıyla sentetik CSV dosyası oluşturur.
function createCsvFile() {
  return new File(
    [
      "Customer ID,First Name,Last Name,National ID," +
        "Email,Phone,Birth Date,Created Date\n" +
        "TEST-001,Test,Customer,10000000146," +
        "test@example.com,+905550000000," +
        "1990-01-15,2026-12-04T10:00:00Z\n",
    ],
    "customers.csv",
    { type: "text/csv" },
  );
}

describe("NewImport", () => {
  beforeEach(() => {
    mocks.uploadCsv.mockReset();
    mocks.reset.mockReset();
  });

  it("disables upload when no file is selected", () => {
    renderPage();

    expect(
      screen.getByRole("button", {
        name: "Aktarımı Başlat",
      }),
    ).toBeDisabled();
  });

  it("rejects non-CSV files", () => {
    const { input } = renderPage();

    const file = new File(["Invalid content"], "customers.txt", {
      type: "text/plain",
    });

    fireEvent.change(input, {
      target: { files: [file] },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Lütfen CSV formatında bir dosya seçin.",
    );

    expect(
      screen.getByRole("button", {
        name: "Aktarımı Başlat",
      }),
    ).toBeDisabled();

    expect(mocks.uploadCsv).not.toHaveBeenCalled();
  });

  it("rejects empty CSV files", () => {
    const { input } = renderPage();

    const file = new File([], "empty.csv", { type: "text/csv" });

    fireEvent.change(input, {
      target: { files: [file] },
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Dosya boş olamaz.");
  });

  it("rejects multiple dropped files", () => {
    renderPage();

    fireEvent.drop(
      screen.getByRole("heading", {
        name: "CSV dosyanızı sürükleyip bırakın",
      }),
      {
        dataTransfer: {
          files: [createCsvFile(), createCsvFile()],
        },
      },
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Her aktarım için yalnızca bir dosya seçin.",
    );
  });

  it("uploads a valid file and navigates to its detail page", async () => {
    const user = userEvent.setup();

    mocks.uploadCsv.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        id: JOB_ID,
      }),
    });

    const { input } = renderPage();

    const file = createCsvFile();

    fireEvent.change(input, {
      target: { files: [file] },
    });

    expect(screen.getByText("customers.csv")).toBeInTheDocument();

    const button = screen.getByRole("button", {
      name: "Aktarımı Başlat",
    });

    expect(button).toBeEnabled();

    await user.click(button);

    expect(mocks.uploadCsv).toHaveBeenCalledTimes(1);

    expect(mocks.uploadCsv).toHaveBeenCalledWith(file);

    expect(
      await screen.findByRole("heading", {
        name: "Aktarım oluşturuldu",
      }),
    ).toBeInTheDocument();
  });
});
