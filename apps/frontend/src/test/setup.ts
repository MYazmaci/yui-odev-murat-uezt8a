import "@testing-library/jest-dom/vitest";

import { afterEach } from "vitest";

import { cleanup } from "@testing-library/react";

// Her test sonrasında render edilen DOM'u temizler.
afterEach(() => {
  cleanup();
});
