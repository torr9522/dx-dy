import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Server } from "node:http";
import {
  createApp,
  SESSION_TOUCH_INTERVAL_MS,
  type Options,
} from "../apps/api/src/app";
import { vless } from "./fixtures";

const password = "Synthetic-session-timing-password-123!";
const options: Options = {
  database: ":memory:",
  masterKey: "7".repeat(64),
  initialPassword: password,
  adminBase: "http://localhost:3000",
  subscriptionBase: "http://localhost:3000",
};
const openSystems: Awaited<ReturnType<typeof createApp>>[] = [];
const openServers: Server[] = [];
const open = async (overrides: Partial<Options> = {}) => {
  const system = await createApp({ ...options, ...overrides });
  openSystems.push(system);
  return system;
};
const login = async (
  system: Awaited<ReturnType<typeof createApp>>,
  agent = request.agent(system.app),
) => {
  const response = await agent
    .post("/api/auth/login")
    .send({ username: "admin", password })
    .expect(200);
  return { agent, csrf: String(response.body.csrf), response };
};
const totalChanges = (system: Awaited<ReturnType<typeof createApp>>) =>
  Number(system.store.get("SELECT total_changes() AS count")?.count);
const serve = (system: Awaited<ReturnType<typeof createApp>>) => {
  const server = system.app.listen(0);
  openServers.push(server);
  return server;
};
const makeStale = (system: Awaited<ReturnType<typeof createApp>>) => {
  const stale = new Date(
    Date.now() - SESSION_TOUCH_INTERVAL_MS - 1_000,
  ).toISOString();
  system.store.run("UPDATE admin_sessions SET last_seen_at=?", stale);
  return stale;
};

afterEach(() => {
  vi.restoreAllMocks();
  while (openServers.length) openServers.pop()?.close();
  while (openSystems.length) openSystems.pop()?.store.close();
});

describe("session touch throttling", () => {
  it("does not persist a touch for every authenticated request", async () => {
    const system = await open();
    const { agent } = await login(system, request.agent(serve(system)));
    const before = system.store.get(
      "SELECT last_seen_at,expires_at FROM admin_sessions",
    )!;
    const changes = totalChanges(system);

    await Promise.all([
      agent.get("/api/nodes").expect(200),
      agent.get("/api/node-groups").expect(200),
      agent.get("/api/subscriptions").expect(200),
      agent.get("/api/settings").expect(200),
    ]);

    expect(totalChanges(system) - changes).toBe(0);
    expect(
      system.store.get("SELECT last_seen_at,expires_at FROM admin_sessions"),
    ).toEqual(before);
  });

  it("coalesces ten concurrent requests into one conditional touch", async () => {
    const system = await open();
    const { agent } = await login(system, request.agent(serve(system)));
    const expires = String(
      system.store.get("SELECT expires_at FROM admin_sessions")?.expires_at,
    );
    const stale = makeStale(system);
    const changes = totalChanges(system);

    await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        agent.get(index % 2 ? "/api/nodes" : "/api/settings").expect(200),
      ),
    );

    expect(totalChanges(system) - changes).toBe(1);
    const session = system.store.get(
      "SELECT last_seen_at,expires_at FROM admin_sessions",
    )!;
    expect(Date.parse(String(session.last_seen_at))).toBeGreaterThan(
      Date.parse(stale),
    );
    expect(session.expires_at).toBe(expires);
  });

  it("touches two different stale sessions independently", async () => {
    const system = await open();
    const server = serve(system);
    const first = await login(system, request.agent(server));
    const second = await login(system, request.agent(server));
    makeStale(system);
    const changes = totalChanges(system);

    await Promise.all([
      ...Array.from({ length: 5 }, () => first.agent.get("/api/nodes")),
      ...Array.from({ length: 5 }, () => second.agent.get("/api/nodes")),
    ]);

    expect(totalChanges(system) - changes).toBe(2);
    expect(system.store.all("SELECT * FROM admin_sessions")).toHaveLength(2);
  });

  it("preserves logout, rotation and fixed expiration", async () => {
    const system = await open();
    const first = await login(system);
    const firstCookie = String(first.response.headers["set-cookie"]?.[0]).split(
      ";",
      1,
    )[0];
    const originalHash = system.store.get(
      "SELECT session_hash FROM admin_sessions",
    )?.session_hash;
    const rotated = await first.agent
      .post("/api/auth/login")
      .send({ username: "admin", password })
      .expect(200);
    expect(system.store.all("SELECT * FROM admin_sessions")).toHaveLength(1);
    await request(system.app)
      .get("/api/nodes")
      .set("Cookie", firstCookie)
      .expect(401);
    expect(
      system.store.get("SELECT session_hash FROM admin_sessions")?.session_hash,
    ).not.toBe(originalHash);
    await first.agent
      .post("/api/auth/logout")
      .set("X-CSRF-Token", rotated.body.csrf)
      .expect(200);
    await first.agent.get("/api/nodes").expect(401);
    expect(system.store.all("SELECT * FROM admin_sessions")).toHaveLength(0);
  });

  it("recovers persisted sessions after restart without reviving expiration", async () => {
    const directory = mkdtempSync(path.join(tmpdir(), "dxdy-session-restart-"));
    const database = path.join(directory, "dx-dy.db");
    try {
      const first = await open({ database });
      const authenticated = await login(first);
      const cookie = String(
        authenticated.response.headers["set-cookie"]?.[0],
      ).split(";", 1)[0];
      first.store.close();
      openSystems.splice(openSystems.indexOf(first), 1);

      const restarted = await open({ database });
      await request(restarted.app)
        .get("/api/nodes")
        .set("Cookie", cookie)
        .expect(200);
      restarted.store.run(
        "UPDATE admin_sessions SET expires_at=?",
        new Date(Date.now() - 1_000).toISOString(),
      );
      restarted.store.close();
      openSystems.splice(openSystems.indexOf(restarted), 1);

      const expiredRestart = await open({ database });
      await request(expiredRestart.app)
        .get("/api/nodes")
        .set("Cookie", cookie)
        .expect(401);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

describe("protected Server-Timing", () => {
  const metrics = (header: string) =>
    new Map(
      header.split(",").map((part) => {
        const match = /^\s*([a-z_]+);dur=(\d+(?:\.\d+)?)$/.exec(part);
        if (!match) throw new Error(`Invalid Server-Timing metric: ${part}`);
        return [match[1], Number(match[2])] as const;
      }),
    );

  it("reports measured management stages without sensitive material", async () => {
    const system = await open();
    system.store.addNodeGroup("Timing Group");
    const { agent, csrf } = await login(system);
    for (const route of [
      "/api/nodes",
      "/api/node-groups",
      "/api/subscriptions",
      "/api/settings",
    ]) {
      const response = await agent.get(route).expect(200);
      const header = String(response.headers["server-timing"]);
      const parsed = metrics(header);
      expect(parsed.has("session")).toBe(true);
      expect(parsed.has("database")).toBe(true);
      expect(parsed.has("total")).toBe(true);
      expect([...parsed.values()].every((duration) => duration >= 0)).toBe(
        true,
      );
      expect(header).not.toMatch(
        /cookie|token|session_hash|csrf|password|select|insert|update|uri/i,
      );
    }

    const preview = await agent
      .post("/api/nodes/preview")
      .set("X-CSRF-Token", csrf)
      .send({ text: vless })
      .expect(200);
    expect([...metrics(preview.headers["server-timing"]).keys()]).toEqual(
      expect.arrayContaining([
        "session",
        "validation",
        "database",
        "parser",
        "total",
      ]),
    );

    const imported = await agent
      .post("/api/nodes/import")
      .set("X-CSRF-Token", csrf)
      .send({ items: [{ uri: vless, name: "Timing Node" }] })
      .expect(201);
    expect(imported.body[0]).toMatchObject({
      name: "Timing Node",
      group_id: 1,
      group_name: "Timing Group",
      references: 0,
      collection_ids: [],
      semantic_key: expect.any(String),
    });
    expect([...metrics(imported.headers["server-timing"]).keys()]).toEqual(
      expect.arrayContaining([
        "session",
        "validation",
        "database",
        "parser",
        "transaction",
        "total",
      ]),
    );
  });

  it("does not expose timings to unauthenticated, forbidden or public requests", async () => {
    const system = await open();
    const unauthenticated = await request(system.app).get("/api/nodes");
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.headers["server-timing"]).toBeUndefined();

    const { agent } = await login(system);
    const forbidden = await agent
      .post("/api/nodes/import")
      .set("X-CSRF-Token", "invalid")
      .send({ items: [{ uri: vless }] });
    expect(forbidden.status).toBe(403);
    expect(forbidden.headers["server-timing"]).toBeUndefined();

    const publicResponse = await request(system.app).get(
      `/s/${"A".repeat(43)}`,
    );
    expect(publicResponse.status).toBe(404);
    expect(publicResponse.headers["server-timing"]).toBeUndefined();
  });

  it("keeps safe timings on authenticated internal errors", async () => {
    const system = await open();
    const { agent } = await login(system);
    vi.spyOn(system.store, "nodes").mockImplementationOnce(() => {
      throw new Error("synthetic private database detail");
    });
    const response = await agent.get("/api/nodes").expect(500);
    const header = String(response.headers["server-timing"]);
    expect([...metrics(header).keys()]).toEqual(
      expect.arrayContaining(["session", "database", "total"]),
    );
    expect(JSON.stringify(response.body)).not.toContain("synthetic private");
    expect(header).not.toContain("synthetic private");
  });
});
