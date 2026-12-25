/** Local, disposable Next.js test application. Never changes the production auth adapter. */
import { spawn } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium, expect } from "@playwright/test";
import { runMigrations } from "@/server/infrastructure/persistence/mongodb";
import { auditOversightMigrations } from "@/server/modules/audit-oversight";
import { evaluationMigrations } from "@/server/modules/evaluation";
import { examinationMigrations } from "@/server/modules/examinations";
import { createMongoTestDatabase } from "./mongodb-test-database";

async function main() {
  for (const path of [".env.development.local", ".env.local", ".env"])
    if (existsSync(path)) process.loadEnvFile(path);
  const test = await createMongoTestDatabase();
  const dir = mkdtempSync(join(tmpdir(), "vc-exam-"));
  const port = 32000 + Math.floor(Math.random() * 10000);
  const baseURL = `http://127.0.0.1:${port}`;
  try {
    await runMigrations(test.database, [
      ...auditOversightMigrations,
      ...examinationMigrations,
      ...evaluationMigrations,
    ]);
    symlinkSync(resolve("node_modules"), join(dir, "node_modules"), "dir");
    for (const path of [
      "tsconfig.json",
      "package.json",
      "src/components",
      "src/features",
      "src/shared",
      "src/server",
      "src/app/(learner)/learn/assessments",
      "src/app/(learner)/learn/question-banks",
    ])
      cpSync(path, join(dir, path), { recursive: true });
    const chunks = ".next/static/chunks";
    const sheet = readdirSync(chunks).find(
      (name) =>
        name.endsWith(".css") &&
        readFileSync(join(chunks, name), "utf8").includes(".brand-mark"),
    );
    if (!sheet)
      throw new Error("Run pnpm build to generate the application stylesheet.");
    mkdirSync(join(dir, "public"));
    cpSync(join(chunks, sheet), join(dir, "public/learner.css"));
    writeFileSync(
      join(dir, "src/app/layout.tsx"),
      'export default function Layout({children}){return <html lang="en"><head><link rel="stylesheet" href="/learner.css"/></head><body>{children}</body></html>}',
    );
    writeFileSync(
      join(dir, "src/server/application/auth/current-learner.ts"),
      'import {headers} from "next/headers";export async function getCurrentLearner(){await headers();return {actor:{userId:"isolated-browser-learner"}}}',
    );
    writeFileSync(
      join(dir, "next.config.mjs"),
      "export default {cacheComponents:true,partialPrefetching:true,logging:{serverFunctions:false},devIndicators:false,experimental:{agentFeedback:false}}",
    );
    const child = spawn(
      process.execPath,
      [
        resolve("node_modules/next/dist/bin/next"),
        "dev",
        "--webpack",
        "--hostname",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      {
        cwd: dir,
        stdio: "inherit",
        env: {
          NODE_ENV: "development",
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          NEXT_TELEMETRY_DISABLED: "1",
          MONGODB_URI: process.env.MONGODB_URI,
          MONGODB_DATABASE: test.databaseName,
        },
      },
    );
    try {
      for (let i = 0; i < 90; i++) {
        if (child.exitCode !== null) throw new Error("Test server exited");
        try {
          await fetch(baseURL);
          break;
        } catch {
          await wait(500);
        }
      }
      const browser = await chromium.launch();
      try {
        const page = await browser.newPage({ baseURL });
        page.setDefaultTimeout(90000);
        page.on("pageerror", (e) => console.error(e.message));
        const click = async (name: string) =>
          page.getByRole("button", { name, exact: true }).click();
        await page.goto("/learn/question-banks");
        const leaked: string[] = [];
        page.on("request", (r) => {
          if (new URL(r.url()).searchParams.has("key")) leaked.push(r.method());
        });
        await expect(page.locator("form").first()).toHaveAttribute(
          "method",
          "post",
        );
        await page.getByLabel("Bank name").fill("Test bank");
        const buckets = test.database.collection<{
          _id: string;
          recent: Date[];
        }>("examination_rate_limits");
        const fillBucket = async (category: string, count: number) =>
          buckets.updateOne(
            { _id: `${category}:isolated-browser-learner` },
            { $set: { recent: Array(count).fill(new Date()) } },
            { upsert: true },
          );
        await fillBucket("author", 60);
        const blocked = page.waitForResponse((r) =>
          r.url().endsWith("/assessments/commands"),
        );
        await click("Create bank");
        const limited = await blocked;
        expect(limited.status()).toBe(429);
        expect(Number(limited.headers()["retry-after"])).toBeGreaterThan(0);
        await expect(
          page.getByRole("alert").filter({ hasText: "Try again in" }),
        ).toBeVisible();
        await expect(page.getByLabel("Bank name")).toHaveValue("Test bank");
        expect(
          await test.database.collection("question_banks").countDocuments(),
        ).toBe(0);
        await buckets.deleteOne({ _id: "author:isolated-browser-learner" });
        const created = page.waitForResponse((r) =>
          r.url().endsWith("/assessments/commands"),
        );
        await click("Create bank");
        const creation = await created;
        expect(creation.status()).toBe(200);
        const duplicate = await page.request.post(creation.url(), {
          headers: {
            origin: baseURL,
            "content-type": "application/json",
            "idempotency-key": creation.request().headers()["idempotency-key"],
          },
          data: creation.request().postData(),
        });
        expect(duplicate.status()).toBe(200);
        expect(
          await test.database.collection("question_banks").countDocuments(),
        ).toBe(1);
        await expect(
          page.getByRole("button", { name: "Save question" }),
        ).toBeEnabled({ timeout: 90000 });
        await page
          .getByLabel("Prompt", { exact: true })
          .fill("Choose a response");
        await page.getByLabel(/Items/).fill("Alpha\nBeta");
        await page.getByLabel(/Private answer key/).fill("Beta");
        await click("Save question");
        expect(leaked).toEqual([]);
        await expect(
          page.getByText("Choose a response", { exact: true }),
        ).toBeVisible({ timeout: 90000 });
        await page.getByText("Build an assessment").click();
        await page.waitForLoadState("networkidle");
        await expect(
          page.getByRole("button", { name: "Activate privately" }),
        ).toBeEnabled({ timeout: 90000 });
        await page
          .getByLabel("Title", { exact: true })
          .fill("Practice attempt");
        await page.getByRole("combobox", { name: "Evaluation intent" }).click();
        await page.getByRole("option", { name: "evaluated" }).click();
        await click("Add section");
        await page.getByText("Add a question", { exact: true }).click();
        await click("Test bank · Choose a response");
        await click("Activate privately");
        await page.getByText("Edit private assessment").click();
        await page.waitForLoadState("networkidle");
        await expect(
          page.getByRole("button", { name: "Activate privately" }),
        ).toBeEnabled({ timeout: 90000 });
        await page
          .getByLabel("Title", { exact: true })
          .fill("Edited assessment");
        await click("Activate privately");
        await expect(
          page.getByRole("heading", { name: "Edited assessment" }),
        ).toBeVisible({ timeout: 90000 });
        await page.waitForLoadState("networkidle");
        await click("Start attempt");
        await expect(page.getByText("Choose a response")).toBeVisible({
          timeout: 90000,
        });
        await page.waitForLoadState("networkidle");
        const starts = test.database.collection("examination_start_requests");
        const receipt = await starts.findOne();
        expect(receipt).toBeTruthy();
        await page.goto("/learn/assessments");
        const activeHistoryLink = page.getByRole("link", {
          name: /Edited assessment · active/,
        });
        const playerHref = await activeHistoryLink.getAttribute("href");
        if (!playerHref)
          throw new Error("Active attempt history link is missing.");
        expect(playerHref).toMatch(
          new RegExp(`/learn/assessments/${receipt?.examId}/attempts/`),
        );
        await activeHistoryLink.click();
        await expect(page).toHaveURL(new URL(playerHref, baseURL).toString());
        await expect(page.getByText("Choose a response")).toBeVisible();
        await fillBucket("start", 30);
        for (const id of [receipt?.examId, crypto.randomUUID()]) {
          const denied = await page.request.post(creation.url(), {
            headers: {
              origin: baseURL,
              "content-type": "application/json",
              "idempotency-key": crypto.randomUUID(),
            },
            data: { op: "start", id, request: crypto.randomUUID() },
          });
          expect(denied.status()).toBe(429);
        }
        expect(await starts.countDocuments()).toBe(1);
        await fillBucket("author", 60);
        await page.getByRole("radio", { name: "Alpha" }).click();
        await expect(page.getByText("Unsaved changes")).toBeVisible();
        await expect(page.getByText("Saved", { exact: true })).toBeVisible({
          timeout: 90000,
        });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.reload();
        await expect(page.getByRole("radio", { name: "Alpha" })).toBeChecked();
        await page.waitForLoadState("networkidle");
        // Lose only the reply, after the real server has committed the write.
        await page.evaluate(() => {
          const original = window.fetch;
          window.fetch = async (input, init) => {
            const response = await original(input, init);
            if (new Headers(init?.headers).has("next-action") && response.ok) {
              window.fetch = original;
              await response.arrayBuffer();
              throw new TypeError("Simulated lost acknowledgement");
            }
            return response;
          };
        });
        await page.getByRole("radio", { name: "Beta" }).click();
        await expect(page.getByText(/Save not confirmed/)).toBeVisible({
          timeout: 90000,
        });
        await page.getByRole("radio", { name: "Alpha" }).click();
        await click("Retry save");
        await expect(page.getByText("Saved", { exact: true })).toBeVisible({
          timeout: 90000,
        });
        await page.reload();
        await expect(page.getByRole("radio", { name: "Alpha" })).toBeChecked();
        await page.waitForLoadState("networkidle");
        await page.context().setOffline(true);
        await expect(page.getByText(/Offline\. Unsaved/)).toBeVisible();
        await page.context().setOffline(false);
        await expect(page.getByText("Saved", { exact: true })).toBeVisible();
        await click("Review answers");
        page.once("dialog", (dialog) => dialog.accept());
        await click("Submit attempt");
        await page.getByText("View assessment result").click();
        await expect(
          page.getByText("Result released", { exact: true }),
        ).toBeVisible({
          timeout: 90000,
        });
        await expect(
          page.getByText(/0 of 1 objective responses were correct/),
        ).toBeVisible();
        await expect(page.getByText("Correction history")).toBeVisible();
        expect(leaked).toEqual([]);
        console.log(
          "PASS private authoring, editing, activation, autosave, mobile reload, connectivity, review, submission and released result detail",
        );
      } finally {
        await browser.close();
      }
    } finally {
      child.kill("SIGTERM");
      if (child.exitCode === null)
        await Promise.race([
          new Promise((r) => child.once("exit", r)),
          wait(5000),
        ]);
    }
  } finally {
    await test.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
