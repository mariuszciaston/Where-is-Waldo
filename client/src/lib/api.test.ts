import { expect, it } from "vitest";

import { formatTime } from "./api";

it("shows hours once elapsed time reaches one hour", () => {
  expect(formatTime(3_599_999)).toBe("59:59");
  expect(formatTime(3_600_000)).toBe("01:00:00");
  expect(formatTime(7_384_000)).toBe("02:03:04");
});
