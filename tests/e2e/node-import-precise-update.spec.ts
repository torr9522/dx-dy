import { expect, test } from "@playwright/test";
import { ensureRegressionGroup } from "./group-setup";

test("node import commits the authoritative response without full list reloads", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByLabel("密码", { exact: true })
    .fill("Synthetic-e2e-password-123!");
  await page.getByRole("button", { name: "安全登录", exact: true }).click();
  await expect(page.getByRole("heading", { name: "总览" })).toBeVisible();
  await ensureRegressionGroup(page);

  await page.getByRole("link", { name: "节点库", exact: true }).click();
  const group = page.getByRole("button", {
    name: /^Regression Library\s*\d*$/,
  });
  await group.click();
  const beforeText = (await group.textContent()) || "";
  const beforeCount = Number(beforeText.match(/(\d+)\s*$/)?.[1] || 0);
  const requests: string[] = [];
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    requests.push(`${request.method()} ${new URL(request.url()).pathname}`);
    await route.continue();
  });

  const name = `D0310-PRECISE-${Date.now()}`;
  const uri = `vless://31000000-0000-4000-8000-${String(Date.now()).slice(-12)}@precise-update.example.test:443?encryption=none&security=tls&type=tcp#${name}`;
  await page
    .getByRole("button", { name: "添加 / 批量添加节点", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "粘贴节点链接" });
  await dialog.getByLabel("节点链接", { exact: true }).fill(uri);
  await dialog.getByRole("button", { name: "解析预览", exact: true }).click();
  await expect(dialog.getByLabel("第 1 行名称")).toHaveValue(name);
  await dialog.getByRole("button", { name: "确认导入", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(group).toHaveText(
    new RegExp(`Regression Library\\s*${beforeCount + 1}$`),
  );

  const importIndex = requests.findIndex(
    (entry) => entry === "POST /api/nodes/import",
  );
  expect(importIndex).toBeGreaterThan(-1);
  expect(requests.slice(importIndex + 1)).not.toContain("GET /api/nodes");
  expect(requests.slice(importIndex + 1)).not.toContain("GET /api/node-groups");
});
