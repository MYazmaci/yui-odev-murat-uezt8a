import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Documentation } from "./Documentation";

describe("Documentation", () => {
  it("renders the Turkish documentation by default", () => {
    render(<Documentation />);
    expect(screen.getByRole("heading", { name: "Dokümantasyon" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Türkçe" })).toHaveAttribute("aria-pressed", "true");
  });
  it("links both Swagger languages through the same-origin API proxy", () => {
    render(<Documentation />);
    expect(screen.getByRole("link", { name: "Swagger — Türkçe" })).toHaveAttribute("href", "/api/docs/tr/");
    const english = screen.getByRole("link", { name: "Swagger — English" });
    expect(english).toHaveAttribute("href", "/api/docs/en/");
    expect(english).toHaveAttribute("rel", "noopener noreferrer");
  });
  it("switches document text and the JSON link to English", async () => {
    render(<Documentation />);
    await userEvent.setup().click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByRole("heading", { name: "Documentation" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Complete system architecture" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "OpenAPI JSON" })).toHaveAttribute("href", "/api/docs/en/openapi.json");
  });
  it("renders four named architecture diagrams", () => {
    render(<Documentation />);
    expect(screen.getAllByRole("img")).toHaveLength(4);
    expect(screen.getByRole("heading", { name: "CSV aktarım algoritması" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Veritabanı ilişkileri (ER)" })).toBeInTheDocument();
  });
});
