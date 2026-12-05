import { describe, it, expect, vi } from "vitest";

import { render, screen } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { Pagination } from "./Pagination";

describe("Pagination", () => {
  const defaultProps = {
    page: 1,
    limit: 20,
    total: 100,
    totalPages: 5,
  };

  it("disables previous button on first page", () => {
    render(<Pagination {...defaultProps} onPageChange={vi.fn()} />);

    expect(
      screen.getByRole("button", {
        name: "Önceki",
      }),
    ).toBeDisabled();
  });

  it("requests the next page", async () => {
    const user = userEvent.setup();

    const onPageChange = vi.fn();

    render(<Pagination {...defaultProps} onPageChange={onPageChange} />);

    await user.click(
      screen.getByRole("button", {
        name: "Sonraki",
      }),
    );

    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("requests the previous page", async () => {
    const user = userEvent.setup();

    const onPageChange = vi.fn();

    render(
      <Pagination {...defaultProps} page={3} onPageChange={onPageChange} />,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Önceki",
      }),
    );

    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("disables next button on last page", () => {
    render(<Pagination {...defaultProps} page={5} onPageChange={vi.fn()} />);

    expect(
      screen.getByRole("button", {
        name: "Sonraki",
      }),
    ).toBeDisabled();
  });

  it("disables navigation during a request", () => {
    render(
      <Pagination
        {...defaultProps}
        page={3}
        isFetching
        onPageChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", {
        name: "Önceki",
      }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", {
        name: "Sonraki",
      }),
    ).toBeDisabled();
  });

  it("does not render pagination for empty results", () => {
    render(
      <Pagination
        page={1}
        limit={20}
        total={0}
        totalPages={0}
        onPageChange={vi.fn()}
      />,
    );

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
