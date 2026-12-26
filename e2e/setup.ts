import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";
import pg from "pg";
import { createServer } from "vite";
import { closeAll } from "./cleanup.js";
import { assertTestUrl } from "../server/test/testUrl.js";

export default async function setup() {
  if (existsSync("server/.env")) loadEnvFile("server/.env");
  const source = process.env.TEST_DATABASE_URL ?? "";
  process.env.DEVELOPMENT_DATABASE_URL = process.env.DATABASE_URL ?? "";
  assertTestUrl(source);
  const name = "waldo_" + randomUUID().replaceAll("-", "") + "_test";
  const browser = new URL(source);
  browser.pathname = "/" + name;
  assertTestUrl(browser.href);
  process.env.TEST_DATABASE_URL = process.env.DATABASE_URL = browser.href;

  const admin = new pg.Client({ connectionString: source });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
  } catch (error) {
    await admin.end();
    throw error;
  }
  const cleanup: Array<() => Promise<unknown>> = [
    () => admin.end(),
    () => admin.query(`DROP DATABASE "${name}" WITH (FORCE)`),
  ];
  async function teardown() {
    await closeAll(cleanup);
  }
  try {
    execFileSync("npm", ["run", "prisma:deploy", "-w", "server"], {
      stdio: "inherit",
    });
    const { prisma } = await import("../server/lib/prisma.js");
    cleanup.push(() => prisma.$disconnect());
    const { seedScenes } = await import("../server/prisma/scenes.js");
    await seedScenes(prisma);
    const { createApp } = await import("../server/src/app.js");
    const api = createApp().listen(0, "localhost");
    await once(api, "listening");
    cleanup.push(() => api[Symbol.asyncDispose]());
    const address = api.address();
    if (!address || typeof address === "string")
      throw new Error("Missing API port");
    process.env.VITE_SERVER_DEV_PORT = String(address.port);
    const vite = await createServer({
      root: "client",
      server: { host: "127.0.0.1", port: 15173, strictPort: true },
    });
    cleanup.push(() => vite.close());
    await vite.listen();
    return teardown;
  } catch (error) {
    await teardown();
    throw error;
  }
}
