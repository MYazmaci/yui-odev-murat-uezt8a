import { describe, it, expect, vi } from "vitest";

import { render, screen } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { Button } from "./Button";

describe("Button", () => {
  it("renders button text", () => {
    render(<Button>Dosya Yükle</Button>);

    expect(
      screen.getByRole("button", {
        name: "Dosya Yükle",
      }),
    ).toBeInTheDocument();
  });

  it("calls onClick when clicked", async () => {
    const user = userEvent.setup();

    const onClick = vi.fn();

    render(<Button onClick={onClick}>Dosya Yükle</Button>);

    await user.click(screen.getByRole("button"));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("prevents clicks when disabled", async () => {
    const user = userEvent.setup();

    const onClick = vi.fn();

    render(
      <Button disabled onClick={onClick}>
        Dosya Yükle
      </Button>,
    );

    const button = screen.getByRole("button");

    expect(button).toBeDisabled();

    await user.click(button);

    expect(onClick).not.toHaveBeenCalled();
  });

  it("disables interaction while loading", () => {
    render(<Button isLoading>Yükleniyor</Button>);

    const button = screen.getByRole("button");

    expect(button).toBeDisabled();

    expect(button).toHaveAttribute("aria-busy", "true");
  });
});
