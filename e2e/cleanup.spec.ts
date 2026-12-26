import { test, expect } from "@playwright/test";
import { closeAll } from "./cleanup.js";

test("teardown attempts every callback in reverse order and reports all failures", async () => {
  const calls: string[] = [];
  const close =
    (name: string, fails = false) =>
    async () => {
      calls.push(name);
      if (fails) throw Error(name);
    };
  await expect(
    closeAll([close("admin"), close("database", true), close("server", true)]),
  ).rejects.toMatchObject({
    errors: [Error("server"), Error("database")],
  });
  expect(calls).toEqual(["server", "database", "admin"]);
});
