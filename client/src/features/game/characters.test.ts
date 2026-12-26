import { expect, it } from "vitest";

import { targetPortrait } from "./characters";

it("maps classic character names to their portraits", () => {
  expect(targetPortrait("Waldo")).toBe("/images/waldo.png");
  expect(targetPortrait("Wenda")).toBe("/images/wenda.png");
  expect(targetPortrait("Odlaw")).toBe("/images/odlaw.png");
  expect(targetPortrait("Wizard Whitebeard")).toBe("/images/wizard.png");
  expect(targetPortrait("One")).toBeUndefined();
});
