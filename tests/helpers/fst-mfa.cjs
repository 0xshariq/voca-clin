const fs = require("node:fs");
const { chromium } = require("@playwright/test");
const { createClerkClient } = require("@clerk/nextjs/server");
const { authenticator } = require("otplib");

const owner = "voca-owner-cd918928-22a7-4889-a1cb-55815b9d5170+clerk_test@example.com";
const root = "http://localhost:3000";
const password = process.env.FST_TEST_PASSWORD;
const key = process.env.CLERK_SECRET_KEY;
const pub = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const vault = ".env.fst-private";
process.umask(0o077);

async function code(path) {
  const uri = new URL(fs.readFileSync(path, "utf8"));
  const params = uri.searchParams;
  if (uri.protocol !== "otpauth:" || uri.hostname !== "totp") throw Error("invalid provisioning");
  const otp = authenticator.clone({
    step: Number(params.get("period") || 30),
    digits: Number(params.get("digits") || 6),
    algorithm: (params.get("algorithm") || "SHA1").toLowerCase(),
  });
  const remaining = otp.timeRemaining();
  if (remaining < 8) await new Promise(resolve => setTimeout(resolve, (remaining + 1) * 1000));
  return otp.generate(params.get("secret"));
}

async function login(page, email, password, path) {
  const response = await page.goto(root + "/admin/sign-in", { waitUntil: "domcontentloaded", timeout: 90000 });
  console.log("Staff sign-in page", response.status());
  await page.waitForFunction(() => window.Clerk?.loaded, null, { timeout: 60000 });
  const status = await page.evaluate(async ({ email, password }) => {
    const clerk = window.Clerk;
    if (!clerk.publishableKey?.startsWith("pk_test_") || clerk.session) throw Error("unexpected session");
    const signIn = clerk.client.signIn;
    let result = await signIn.create({ identifier: email, password });
    if (result.status === "needs_client_trust") {
      const factor = result.supportedSecondFactors.find(f => f.strategy === "email_code");
      if (!factor) throw Error("device verification required");
      await signIn.prepareSecondFactor({ strategy: "email_code", emailAddressId: factor.emailAddressId });
      result = await signIn.attemptSecondFactor({ strategy: "email_code", code: "424242" });
    }
    return result.status;
  }, { email, password });
  console.log("Password factor", status);
  if (status === "needs_second_factor") {
    if (!fs.existsSync(path)) throw Error("missing enrollment material");
    await page.evaluate(async code => {
      const result = await window.Clerk.client.signIn.attemptSecondFactor({ strategy: "totp", code });
      if (result.status !== "complete") throw Error("MFA incomplete");
    }, await code(path));
    console.log("Second factor verified");
  } else if (status !== "complete") throw Error("password incomplete");
  await page.evaluate(async () => {
    const clerk = window.Clerk;
    await clerk.setActive({ session: clerk.client.signIn.createdSessionId });
  });
  console.log("Activation returned");
  await page.waitForTimeout(3000);
  await page.goto(root + "/admin/sign-in", { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => window.Clerk?.loaded, null, { timeout: 60000 });
  const state = await page.evaluate(email => ({
    status: window.Clerk.session?.status,
    matches: window.Clerk.user?.primaryEmailAddress?.emailAddress === email,
    pending: !!window.Clerk.session?.currentTask,
  }), email);
  console.log("Session state", state);
  if (!state.matches || state.status !== "active") throw Error("inactive session");
  console.log("Session active");
  return page.evaluate(() => window.Clerk.user.totpEnabled);
}

async function enroll(page, path) {
  if (!fs.existsSync(path)) {
    const uri = await page.evaluate(async password => {
      const { user, session } = window.Clerk;
      if (user.totpEnabled) throw Error("already enrolled");
      let resource;
      try {
        resource = await user.createTOTP();
      } catch (error) {
        if (!error.errors?.some(e => e.code === "session_reverification_required")) throw error;
        await session.startVerification({ level: "first_factor" });
        await session.attemptFirstFactorVerification({ strategy: "password", password });
        resource = await user.createTOTP();
      }
      return resource.uri || "otpauth://totp/FST?secret=" + resource.secret;
    }, password);
    fs.writeFileSync(path, uri, { flag: "wx", mode: 0o600 });
    console.log("Provisioning saved privately");
  }
  const verified = await page.evaluate(async code => {
    const user = window.Clerk.user;
    const result = await user.verifyTOTP({ code });
    await user.reload();
    return result.verified && user.totpEnabled;
  }, await code(path));
  if (!verified) throw Error("enrollment incomplete");
  console.log("Provider confirmed TOTP enrollment");
  await page.evaluate(() => window.Clerk.signOut());
  console.log("Initial session ended");
}

async function run() {
  if (!key?.startsWith("sk_test_") || !pub?.startsWith("pk_test_") ||
      process.env.MONGODB_DATABASE !== "voca_clin" || !password) throw Error("development only");
  if (!fs.existsSync(vault)) fs.mkdirSync(vault, { mode: 0o700 });
  const stat = fs.lstatSync(vault);
  if (!stat.isDirectory() || stat.mode & 0o077) throw Error("unsafe storage");
  const clerk = createClerkClient({ secretKey: key });
  const { data } = await clerk.users.getUserList({ emailAddress: [owner] });
  if (data.length !== 1 || data[0].primaryEmailAddress?.emailAddress !== owner) throw Error("identity mismatch");
  const path = vault + "/owner.totp";
  const host = Buffer.from(pub.slice(8), "base64").toString().replace(/\$$/, "");
  const token = await clerk.testingTokens.createTestingToken();
  const browser = await chromium.launch();
  try {
    const statePath = vault + "/owner.json";
    const reuse = fs.existsSync(statePath) && data[0].totpEnabled;
    const page = await browser.newPage(reuse ? { storageState: statePath } : {});
    await page.route("https://" + host + "/**", route => {
      const url = new URL(route.request().url());
      url.searchParams.set("__clerk_testing_token", token.token);
      return route.continue({ url: url.href });
    });
    if (reuse) {
      await page.goto(root + "/admin/sign-in", { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForFunction(() => window.Clerk?.loaded, null, { timeout: 60000 });
      const active = await page.evaluate(email => {
        const { session, user } = window.Clerk;
        return session?.status === "active" && user?.primaryEmailAddress?.emailAddress === email &&
          user.totpEnabled && session.lastActiveToken?.jwt?.claims?.fva?.[1] >= 0;
      }, owner);
      if (!active) {
        await page.context().clearCookies();
        await page.evaluate(() => localStorage.clear());
        if (!await login(page, owner, password, path)) throw Error("factor absent");
      }
      console.log("Owner session verified");
    }
    const enabled = reuse || await login(page, owner, password, path);
    if (!enabled) {
      await enroll(page, path);
      await page.waitForTimeout(31000);
      if (!await login(page, owner, password, path)) throw Error("factor absent");
    }
    await page.context().storageState({ path: statePath });
    const routes = reuse ? ["/admin/settings/staff", "/admin/approvals", "/admin/audit",
      "/admin/organizations", "/admin/enquiries", "/admin/privacy", "/admin/trust-safety",
      "/admin/activity", "/admin/analytics", "/admin/settings"] : ["/admin", "/admin/users"];
    for (const route of routes) {
      const response = await page.goto(root + route, { timeout: 90000, waitUntil: "domcontentloaded" });
      await page.waitForTimeout(3500);
      const body = await page.locator("body").innerText();
      const labels = ["Operations Overview", "Platform Owner", "Staff governance",
        "Multi-factor authentication required", "Workspaces", "Outstanding governance",
        "Invite staff", "Access denied"].filter(label => body.includes(label));
      console.log(route, response.status(), labels, new URL(page.url()).pathname);
      if (reuse && !labels.includes("Multi-factor authentication required")) break;
    }
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error("Stopped", error.name, error.errors?.map(e => e.code) ?? error.message.match(/(?:net::ERR_[A-Z_]+|[a-z]+_[a-z_]+|Timeout)/)?.[0]);
  process.exitCode = 1;
});
