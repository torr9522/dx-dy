import { expect, test } from "@playwright/test";

test("deep link deduplicates bootstrap and warm dialogs reuse protected cache", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page
    .getByLabel("密码", { exact: true })
    .fill("Synthetic-e2e-password-123!");
  await page.getByRole("button", { name: "安全登录" }).click();
  await expect(page.getByRole("heading", { name: "总览" })).toBeVisible();

  const csrf = (await (await context.request.get("/api/auth/me")).json()).csrf;
  let headers = { "X-CSRF-Token": csrf };
  const profile = await (
    await context.request.post("/api/subscriptions", {
      headers,
      data: { name: "PERF-D039-Cache-E2E", enabled: true },
    })
  ).json();

  const counts = new Map<string, number>();
  const record = (path: string) =>
    counts.set(path, (counts.get(path) ?? 0) + 1);
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === "GET") record(url.pathname);
    await route.continue();
  });

  try {
    let releaseNodes!: () => void;
    const heldNodes = new Promise<void>((resolve) => {
      releaseNodes = resolve;
    });
    let entriesStarted = false;
    await page.route("**/api/nodes", async (route) => {
      await heldNodes;
      await route.fallback();
    });
    await page.route(
      `**/api/subscriptions/${profile.id}/entries`,
      async (route) => {
        entriesStarted = true;
        await route.fallback();
      },
    );
    const navigation = page.goto(`/subscriptions/${profile.id}`);
    try {
      await expect.poll(() => entriesStarted).toBe(true);
    } finally {
      releaseNodes();
    }
    await navigation;
    await expect(
      page.getByRole("button", { name: "添加节点", exact: true }),
    ).toBeVisible();
    expect(counts.get("/api/auth/me")).toBe(1);
    expect(counts.get("/api/nodes")).toBe(1);
    expect(counts.get("/api/node-groups")).toBe(1);
    expect(counts.get("/api/subscriptions")).toBe(1);
    expect(counts.get("/api/settings")).toBe(1);
    expect(counts.get(`/api/subscriptions/${profile.id}/entries`)).toBe(1);

    counts.clear();
    await page
      .getByRole("button", { name: "返回订阅列表", exact: true })
      .click();
    await page
      .locator(".subscription-row")
      .filter({ hasText: profile.name })
      .getByRole("button", { name: "管理订阅", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "添加节点", exact: true }),
    ).toBeVisible();
    expect([...counts.entries()]).toEqual([]);

    await page.getByRole("button", { name: "多客户端", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "多客户端订阅" }),
    ).toBeVisible();
    expect(counts.get(`/api/subscriptions/${profile.id}/clients`)).toBe(1);
    await page
      .getByRole("dialog", { name: "多客户端订阅" })
      .getByRole("button", { name: "关闭" })
      .click();
    counts.clear();
    await page.getByRole("button", { name: "多客户端", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "多客户端订阅" }),
    ).toBeVisible();
    expect([...counts.entries()]).toEqual([]);

    await page
      .getByRole("dialog", { name: "多客户端订阅" })
      .getByRole("button", { name: "关闭" })
      .click();
    await page.getByRole("button", { name: "退出登录" }).click();
    await expect(page.getByRole("button", { name: "安全登录" })).toBeVisible();
    await page
      .getByLabel("密码", { exact: true })
      .fill("Synthetic-e2e-password-123!");
    await page.getByRole("button", { name: "安全登录" }).click();
    await expect(
      page.getByRole("button", { name: "添加节点", exact: true }),
    ).toBeVisible();
    counts.clear();
    await page.getByRole("button", { name: "多客户端", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "多客户端订阅" }),
    ).toBeVisible();
    expect(counts.get(`/api/subscriptions/${profile.id}/clients`)).toBe(1);
    headers = {
      "X-CSRF-Token": (await (await context.request.get("/api/auth/me")).json())
        .csrf,
    };
  } finally {
    await context.request.delete(`/api/subscriptions/${profile.id}`, {
      headers,
    });
  }
});
