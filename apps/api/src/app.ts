import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import argon2 from "argon2";
import { z, ZodError } from "zod";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { performance } from "node:perf_hooks";
import {
  Store,
  now,
  NodeDeleteConflict,
  GroupDeleteConfirmationRequired,
} from "./db";
import {
  adminPasswordSchema,
  hashAdminPassword,
  resetAdminPassword,
} from "./admin-service";
import { normalizeHttpsOrigin, setSubscriptionBase } from "./domain-service";
import { detectClient, renderClient } from "./client-subscription";
import { clientProfiles } from "../../../packages/shared/client-profiles";
import {
  decryptToken,
  digest,
  encryptToken,
  equal,
  randomToken,
} from "./security";
import {
  nodeEditSchema,
  profileSchema,
  type Envelope,
} from "../../../packages/shared/schema";
import {
  editConfig,
  generateURI,
  generateUniversalUriLines,
  generateUniversalBase64Subscription,
  findSemanticDuplicateGroups,
  getNodeSemanticKey,
  parseNode,
  preview,
} from "../../../packages/proxy-adapter";
export type Options = {
  database: string;
  masterKey: string;
  initialPassword: string;
  username?: string;
  secure?: boolean;
  adminBase: string;
  subscriptionBase: string;
  trustProxy?: number;
  loginLimit?: number;
  subscriptionLimit?: number;
  webDir?: string;
};
export const SESSION_TOUCH_INTERVAL_MS = 60_000;
type TimingName =
  | "session"
  | "session_touch"
  | "parser"
  | "validation"
  | "transaction"
  | "database";
type RequestTimings = {
  started: number;
  durations: Map<TimingName, number>;
};
const timings = (res: Response) =>
  res.locals.requestTimings as RequestTimings | undefined;
const measure = <T>(res: Response, name: TimingName, fn: () => T): T => {
  const started = performance.now();
  try {
    return fn();
  } finally {
    const requestTimings = timings(res);
    if (requestTimings)
      requestTimings.durations.set(
        name,
        (requestTimings.durations.get(name) || 0) +
          (performance.now() - started),
      );
  }
};
const installServerTiming = (res: Response) => {
  const originalWriteHead = res.writeHead;
  res.writeHead = function (
    this: Response,
    ...args: Parameters<Response["writeHead"]>
  ) {
    if (!res.headersSent) {
      const requestTimings = timings(res);
      if (requestTimings) {
        const values = [...requestTimings.durations].map(
          ([name, duration]) => `${name};dur=${duration.toFixed(1)}`,
        );
        values.push(
          `total;dur=${(performance.now() - requestTimings.started).toFixed(1)}`,
        );
        res.setHeader("Server-Timing", values.join(", "));
      }
    }
    return originalWriteHead.apply(this, args);
  } as Response["writeHead"];
};
export function normalizeSubscriptionBase(
  input: string,
  allowInsecureLocalhost = false,
) {
  try {
    return normalizeHttpsOrigin(input, allowInsecureLocalhost);
  } catch {
    throw new ApiError(400, "SUBSCRIPTION_BASE_URL", "订阅域名格式不正确");
  }
}
class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
function id(req: Request) {
  return z.coerce.number().int().positive().parse(req.params.id);
}
export async function createApp(options: Options) {
  if (!/^[a-f0-9]{64}$/i.test(options.masterKey))
    throw new Error("APP_MASTER_KEY must be 32-byte hex");
  const key = Buffer.from(options.masterKey, "hex");
  const store = new Store(options.database);
  await store.migrate();
  if (!store.settings().instance_id) store.set("instance_id", randomUUID());
  const persistedSubscriptionBase = store.settings().subscription_base_url;
  const normalizedSubscriptionBase = normalizeSubscriptionBase(
    persistedSubscriptionBase
      ? String(persistedSubscriptionBase)
      : options.subscriptionBase,
    !options.secure,
  );
  if (persistedSubscriptionBase !== normalizedSubscriptionBase)
    store.set("subscription_base_url", normalizedSubscriptionBase);
  if (!store.get("SELECT id FROM admins")) {
    if (options.initialPassword.length < 20)
      throw new Error("Initial password must be at least 20 characters");
    store.run(
      "INSERT INTO admins VALUES(1,?,?,?,?)",
      options.username || "admin",
      await hashAdminPassword(options.initialPassword),
      now(),
      now(),
    );
  }
  const dummy = await argon2.hash(randomToken(), {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", options.trustProxy || false);
  app.use(
    helmet({
      referrerPolicy: { policy: "no-referrer" },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: options.secure ? [] : null,
        },
      },
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    next();
  });
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  const adminHost = new URL(options.adminBase).host.toLowerCase();
  const subscriptionBase = () => String(store.settings().subscription_base_url);
  const buildSubscriptionUrl = (token: string) =>
    `${subscriptionBase()}/s/${token}`;
  app.use((req, res, next) => {
    const host = String(req.headers.host || "").toLowerCase();
    const loopbackHealth =
      req.path === "/health" &&
      /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
    if (loopbackHealth) return next();
    const subscriptionHost = new URL(subscriptionBase()).host.toLowerCase();
    const sameDomain = adminHost === subscriptionHost;
    const storedLegacyHosts = store.settings().subscription_legacy_hosts;
    const legacyHosts = Array.isArray(storedLegacyHosts)
      ? storedLegacyHosts.map(String).map((value) => value.toLowerCase())
      : [];
    const subscriptionOnlyHost =
      host === subscriptionHost || legacyHosts.includes(host);
    if (
      !sameDomain &&
      subscriptionOnlyHost &&
      host !== adminHost &&
      req.path !== "/health" &&
      !["/s/", "/smart/", "/client/"].some((prefix) =>
        req.path.startsWith(prefix),
      )
    )
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "接口不存在" } });
    if (!sameDomain && host !== adminHost && !subscriptionOnlyHost)
      return res
        .status(421)
        .json({ error: { code: "HOST", message: "主机不允许" } });
    next();
  });
  const limiter = (limit: number) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: {
        error: { code: "RATE_LIMIT", message: "请求过于频繁，请稍后重试" },
      },
    });
  const cookie = {
    httpOnly: true,
    secure: !!options.secure,
    sameSite: "strict" as const,
    path: "/",
    maxAge: 12 * 60 * 60 * 1000,
  };
  const fail = (status: number, code: string, message: string) => {
    throw new ApiError(status, code, message);
  };
  const parseURI = (text: string) => {
    try {
      return parseNode(text);
    } catch {
      return fail(400, "PARSE", "节点链接解析失败，请检查格式与参数");
    }
  };
  app.get("/health", (_req, res) => {
    store.get("SELECT 1");
    res.json({
      name: "dx-dy",
      status: "ok",
      database: "ok",
      version: "0.3.10",
    });
  });
  app.post(
    "/api/auth/login",
    limiter(options.loginLimit ?? 15),
    async (req, res) => {
      if (req.headers.origin && req.headers.origin !== options.adminBase)
        return fail(403, "ORIGIN", "来源不允许");
      const input = z
        .object({
          username: z.string().max(100),
          password: z.string().max(1000),
        })
        .parse(req.body);
      const a = store.get(
        "SELECT * FROM admins WHERE username=?",
        input.username,
      );
      const valid = await argon2.verify(
        String(a?.password_hash || dummy),
        input.password,
      );
      if (!a || !valid) return fail(401, "LOGIN", "用户名或密码错误");
      store.run("DELETE FROM admin_sessions WHERE expires_at<?", now());
      if (req.cookies.psm_session)
        store.run(
          "DELETE FROM admin_sessions WHERE session_hash=?",
          digest(req.cookies.psm_session),
        );
      const session = randomToken(),
        csrf = randomToken();
      const t = now();
      store.run(
        "INSERT INTO admin_sessions VALUES(?,1,?,?,?,?)",
        digest(session),
        csrf,
        new Date(Date.now() + cookie.maxAge).toISOString(),
        t,
        t,
      );
      res
        .cookie("psm_session", session, cookie)
        .json({ username: String(a.username), csrf });
    },
  );
  app.use("/api", (req, res, next) => {
    res.locals.requestTimings = {
      started: performance.now(),
      durations: new Map<TimingName, number>(),
    } satisfies RequestTimings;
    const raw = req.cookies.psm_session;
    if (typeof raw !== "string")
      return next(new ApiError(401, "UNAUTHORIZED", "请先登录"));
    const sessionHash = digest(raw);
    const checkedAt = now();
    const session = measure(res, "session", () =>
      store.get(
        "SELECT * FROM admin_sessions WHERE session_hash=? AND expires_at>?",
        sessionHash,
        checkedAt,
      ),
    );
    if (!session) return next(new ApiError(401, "UNAUTHORIZED", "会话已过期"));
    res.locals.session = session;
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      if (
        !equal(
          String(req.headers["x-csrf-token"] || ""),
          String(session.csrf_token),
        )
      )
        return next(new ApiError(403, "CSRF", "安全校验失败，请刷新登录状态"));
      if (req.headers.origin && req.headers.origin !== options.adminBase)
        return next(new ApiError(403, "ORIGIN", "来源不允许"));
    }
    const lastSeenAt = Date.parse(String(session.last_seen_at));
    if (
      !Number.isFinite(lastSeenAt) ||
      Date.now() - lastSeenAt >= SESSION_TOUCH_INTERVAL_MS
    )
      measure(res, "session_touch", () =>
        store.run(
          "UPDATE admin_sessions SET last_seen_at=? WHERE session_hash=? AND last_seen_at=? AND expires_at>?",
          checkedAt,
          sessionHash,
          String(session.last_seen_at),
          checkedAt,
        ),
      );
    installServerTiming(res);
    next();
  });
  app.get("/api/auth/me", (_req, res) =>
    res.json({
      username: store.get("SELECT username FROM admins WHERE id=1")?.username,
      csrf: res.locals.session.csrf_token,
    }),
  );
  app.post("/api/auth/logout", (_req, res) => {
    store.run(
      "DELETE FROM admin_sessions WHERE session_hash=?",
      String(res.locals.session.session_hash),
    );
    res.clearCookie("psm_session", cookie).json({ ok: true });
  });
  app.post("/api/auth/password", limiter(10), async (req, res) => {
    const x = z
      .object({ current: z.string(), password: adminPasswordSchema })
      .parse(req.body);
    const admin = store.get("SELECT * FROM admins WHERE id=1");
    if (!(await argon2.verify(String(admin?.password_hash), x.current)))
      return fail(400, "PASSWORD", "当前密码错误");
    await resetAdminPassword(store, x.password);
    res.clearCookie("psm_session", cookie).json({ ok: true });
  });
  app.get("/api/nodes", (_req, res) =>
    res.json(
      measure(res, "database", () =>
        store.nodes().map((node) => ({
          ...node,
          semantic_key: getNodeSemanticKey(node),
        })),
      ),
    ),
  );
  const nodeGroupSchema = z.object({
    name: z.string().trim().min(1).max(100),
  });
  const getNodeGroup = (groupId: number) =>
    store.nodeGroups().find((group) => group.id === groupId) ||
    fail(404, "NOT_FOUND", "节点分组不存在");
  const resolveNodeGroup = (groupId?: number) => {
    if (groupId) return getNodeGroup(groupId).id;
    const available = store.nodeGroups();
    if (available.length === 1) return available[0].id;
    return fail(400, "GROUP_REQUIRED", "请先创建并选择节点分组");
  };
  app.get("/api/node-groups", (_req, res) =>
    res.json(measure(res, "database", () => store.nodeGroups())),
  );
  app.post("/api/node-groups", (req, res) => {
    const { name } = nodeGroupSchema.parse(req.body);
    if (
      store.get("SELECT id FROM node_groups WHERE name=? COLLATE NOCASE", name)
    )
      return fail(409, "GROUP_NAME", "分组名称已存在");
    const group = getNodeGroup(store.addNodeGroup(name));
    res.status(201).json(group);
  });
  app.patch("/api/node-groups/:id", (req, res) => {
    const groupId = id(req),
      { name } = nodeGroupSchema.parse(req.body);
    getNodeGroup(groupId);
    if (
      store.get(
        "SELECT id FROM node_groups WHERE name=? COLLATE NOCASE AND id<>?",
        name,
        groupId,
      )
    )
      return fail(409, "GROUP_NAME", "分组名称已存在");
    store.run(
      "UPDATE node_groups SET name=?,updated_at=? WHERE id=?",
      name,
      now(),
      groupId,
    );
    res.json(getNodeGroup(groupId));
  });
  app.get("/api/node-groups/:id/delete-impact", (req, res) => {
    const impact = store.groupDeleteImpact(id(req));
    if (!impact) return fail(404, "NOT_FOUND", "分组不存在");
    res.json(impact);
  });
  app.delete("/api/node-groups/:id", (req, res) => {
    const { confirm = false } = z
      .object({ confirm: z.boolean().optional() })
      .parse(req.body ?? {});
    const result = store.deleteNodeGroup(id(req), confirm);
    if (!result) return fail(404, "NOT_FOUND", "分组不存在");
    res.json(result);
  });
  const collectionSchema = z.object({
    name: z.string().trim().min(1).max(100),
    remark: z.string().max(2000).default(""),
  });
  const requireCollections = (ids: number[]) => {
    if (
      ids.some(
        (collectionId) =>
          !store.get(
            "SELECT id FROM node_collections WHERE id=?",
            collectionId,
          ),
      )
    )
      fail(400, "COLLECTION", "含不存在的节点集合");
  };
  app.use(
    ["/api/collections", "/api/collection-memberships"],
    (_req, res, next) => {
      res.setHeader("Deprecation", "true");
      next();
    },
  );
  app.get("/api/collections", (_req, res) => res.json(store.collections()));
  app.post("/api/collections", (req, res) => {
    const x = collectionSchema.parse(req.body),
      t = now();
    if (store.get("SELECT id FROM node_collections WHERE name=?", x.name))
      return fail(409, "COLLECTION_NAME", "集合名称已存在");
    const position = Number(
      store.get("SELECT COALESCE(MAX(position),-1)+1 p FROM node_collections")
        ?.p,
    );
    const r = store.run(
      "INSERT INTO node_collections(name,remark,position,created_at,updated_at) VALUES(?,?,?,?,?)",
      x.name,
      x.remark,
      position,
      t,
      t,
    );
    res
      .status(201)
      .json(
        store.collections().find((c) => c.id === Number(r.lastInsertRowid)),
      );
  });
  app.patch("/api/collections/:id", (req, res) => {
    const collectionId = id(req),
      x = collectionSchema.parse(req.body);
    if (!store.get("SELECT id FROM node_collections WHERE id=?", collectionId))
      return fail(404, "NOT_FOUND", "集合不存在");
    if (
      store.get(
        "SELECT id FROM node_collections WHERE name=? AND id<>?",
        x.name,
        collectionId,
      )
    )
      return fail(409, "COLLECTION_NAME", "集合名称已存在");
    store.run(
      "UPDATE node_collections SET name=?,remark=?,updated_at=? WHERE id=?",
      x.name,
      x.remark,
      now(),
      collectionId,
    );
    res.json(store.collections().find((c) => c.id === collectionId));
  });
  app.put("/api/collections/order", (req, res) => {
    const ids = z
        .object({
          ids: z
            .array(z.number().int().positive())
            .max(200)
            .refine((v) => new Set(v).size === v.length),
        })
        .parse(req.body).ids,
      existing = store.collections().map((c) => c.id);
    if (
      ids.length !== existing.length ||
      ids.some((i) => !existing.includes(i))
    )
      return fail(400, "ORDER", "集合顺序必须包含全部集合");
    store.transaction(() =>
      ids.forEach((collectionId, position) =>
        store.run(
          "UPDATE node_collections SET position=?,updated_at=? WHERE id=?",
          position,
          now(),
          collectionId,
        ),
      ),
    );
    res.json(store.collections());
  });
  app.delete("/api/collections/:id", (req, res) => {
    const collectionId = id(req);
    if (!store.get("SELECT id FROM node_collections WHERE id=?", collectionId))
      return fail(404, "NOT_FOUND", "集合不存在");
    store.run("DELETE FROM node_collections WHERE id=?", collectionId);
    res.json({ ok: true });
  });
  const membershipSchema = z.object({
    node_ids: z
      .array(z.number().int().positive())
      .min(1)
      .max(500)
      .refine((values) => new Set(values).size === values.length),
  });
  const requireCollectionAndNodes = (
    collectionId: number,
    nodeIds: number[],
  ) => {
    if (!store.get("SELECT id FROM node_collections WHERE id=?", collectionId))
      return fail(404, "NOT_FOUND", "节点集合不存在");
    const placeholders = nodeIds.map(() => "?").join(",");
    const count = Number(
      store.get(
        `SELECT COUNT(*) AS count FROM nodes WHERE id IN (${placeholders})`,
        ...nodeIds,
      )?.count,
    );
    if (count !== nodeIds.length)
      return fail(400, "NODE_IDS", "包含不存在的节点");
  };
  app.post("/api/collections/:id/nodes", (req, res) => {
    const collectionId = id(req),
      { node_ids } = membershipSchema.parse(req.body);
    requireCollectionAndNodes(collectionId, node_ids);
    store.transaction(() =>
      store.addCollectionMembers([collectionId], node_ids),
    );
    res.json({ collection_id: collectionId, node_ids });
  });
  app.delete("/api/collections/:id/nodes", (req, res) => {
    const collectionId = id(req),
      { node_ids } = membershipSchema.parse(req.body);
    requireCollectionAndNodes(collectionId, node_ids);
    store.transaction(() =>
      store.removeCollectionMembers([collectionId], node_ids),
    );
    res.json({ collection_id: collectionId, node_ids });
  });
  app.put("/api/collection-memberships", (req, res) => {
    const { action, collection_ids, node_ids } = z
      .object({
        action: z.enum(["add", "remove", "set"]),
        collection_ids: z
          .array(z.number().int().positive())
          .max(100)
          .refine((values) => new Set(values).size === values.length),
        node_ids: membershipSchema.shape.node_ids,
      })
      .parse(req.body);
    requireCollections(collection_ids);
    const placeholders = node_ids.map(() => "?").join(",");
    const count = Number(
      store.get(
        `SELECT COUNT(*) AS count FROM nodes WHERE id IN (${placeholders})`,
        ...node_ids,
      )?.count,
    );
    if (count !== node_ids.length)
      return fail(400, "NODE_IDS", "包含不存在的节点");
    store.transaction(() => {
      if (action === "add")
        store.addCollectionMembers(collection_ids, node_ids);
      else if (action === "remove")
        store.removeCollectionMembers(collection_ids, node_ids);
      else store.replaceCollectionMembers(collection_ids, node_ids);
    });
    res.json({ action, collection_ids, node_ids });
  });
  const rejectSemanticDuplicates = (
    nodes: (Envelope & { id?: number; name?: string; protocol?: string })[],
  ) => {
    const duplicateGroups = findSemanticDuplicateGroups(nodes);
    if (!duplicateGroups.length) return;
    throw new ApiError(
      422,
      "DUPLICATE_SEMANTICS",
      "存在重复连接配置，请取消重复节点后再保存",
      {
        duplicates: duplicateGroups.flatMap(({ nodes: group }) =>
          group.slice(1).map((node) => ({
            node_id: node.id,
            display_name: node.normalized_config.name,
            protocol: node.normalized_config.type,
            duplicate_of_node_id: group[0].id,
            duplicate_of: group[0].normalized_config.name,
          })),
        ),
      },
    );
  };
  const rejectGlobalGroupDuplicates = (
    nodes: (Envelope & {
      id?: number;
      group_id?: number;
      name?: string;
      protocol?: string;
    })[],
  ) => {
    const groups = new Map<number, typeof nodes>();
    for (const node of nodes) {
      const groupId = Number(node.group_id);
      groups.set(groupId, [...(groups.get(groupId) || []), node]);
    }
    for (const group of groups.values()) rejectSemanticDuplicates(group);
  };
  const rejectNewGlobalDuplicates = (
    candidates: Envelope[],
    groupId: number,
    excludeId?: number,
  ) => {
    const existing: Envelope[] = store
      .nodes()
      .filter((node) => node.id !== excludeId && node.group_id === groupId);
    for (const candidate of candidates) {
      const key = getNodeSemanticKey(candidate);
      const match = existing.find((node) => getNodeSemanticKey(node) === key);
      if (match) rejectSemanticDuplicates([match, candidate]);
      existing.push(candidate);
    }
  };
  app.post("/api/nodes/preview", (req, res) => {
    const { text, group_id: requestedGroupId } = measure(
      res,
      "validation",
      () =>
        z
          .object({
            text: z.string().min(1).max(200000),
            group_id: z.number().int().positive().optional(),
          })
          .parse(req.body),
    );
    const group_id = measure(res, "database", () =>
      resolveNodeGroup(requestedGroupId),
    );
    if (text.split("\n").length > 300)
      return fail(400, "LIMIT", "每批最多 300 行");
    const existing = measure(res, "database", () =>
      store.nodes().filter((node) => node.group_id === group_id),
    );
    res.json(measure(res, "parser", () => preview(text, existing)));
  });
  app.post("/api/nodes/import", (req, res) => {
    const { items, collection_ids, group_id } = measure(res, "validation", () =>
      z
        .object({
          group_id: z.number().int().positive().optional(),
          collection_ids: z
            .array(z.number().int().positive())
            .max(100)
            .default([]),
          items: z
            .array(
              z.object({
                uri: z.string().max(20000),
                name: z.string().min(1).max(200).optional(),
              }),
            )
            .min(1)
            .max(300),
        })
        .parse(req.body),
    );
    const resolvedGroupId = measure(res, "database", () => {
      const resolved = resolveNodeGroup(group_id);
      requireCollections(collection_ids);
      return resolved;
    });
    const parsed = measure(res, "parser", () =>
      items.map((x) => {
        const e = parseURI(x.uri);
        if (x.name) e.normalized_config.name = x.name;
        return e;
      }),
    );
    measure(res, "database", () =>
      rejectNewGlobalDuplicates(parsed, resolvedGroupId),
    );
    const ids = measure(res, "transaction", () =>
      store.transaction(() =>
        parsed.map((e) => {
          const nodeId = store.addNode(e, "", [], true, resolvedGroupId);
          store.setCollections(nodeId, collection_ids);
          return nodeId;
        }),
      ),
    );
    const created = measure(res, "database", () =>
      ids.map((nodeId) => {
        const node = store.findNode(nodeId)!;
        return { ...node, semantic_key: getNodeSemanticKey(node) };
      }),
    );
    res.status(201).json(created);
  });
  app.post("/api/node-groups/:id/copy", (req, res) => {
    const groupId = id(req);
    getNodeGroup(groupId);
    const { node_ids } = z
      .object({
        node_ids: z
          .array(z.number().int().positive())
          .min(1)
          .max(300)
          .refine((values) => new Set(values).size === values.length),
      })
      .parse(req.body);
    const byId = new Map(store.nodes().map((node) => [node.id, node]));
    const sources = node_ids.map((nodeId) => byId.get(nodeId));
    if (sources.some((node) => !node))
      return fail(400, "NODE_IDS", "含不存在的节点");
    if (sources.some((node) => node!.group_id === groupId))
      return fail(400, "COPY_SOURCE", "只能从其他分组复制节点");
    rejectNewGlobalDuplicates(
      sources.map((node) => node!),
      groupId,
    );
    const ids = store.transaction(() =>
      sources.map((node) => {
        const source = node!;
        const envelope: Envelope = {
          original_uri: source.original_uri,
          normalized_config: source.normalized_config,
          unknown_params: source.unknown_params,
          parser_name: source.parser_name,
          parser_version: source.parser_version,
          parse_warnings: source.parse_warnings,
          unsupported_fields: source.unsupported_fields,
        };
        const created = store.addNode(
          envelope,
          source.remark,
          source.tags,
          source.enabled,
          groupId,
        );
        return created;
      }),
    );
    res.status(201).json(ids.map((nodeId) => store.findNode(nodeId)));
  });
  const getNode = (req: Request) =>
    store.findNode(id(req)) || fail(404, "NOT_FOUND", "节点不存在");
  app.get("/api/nodes/:id/uri", (req, res) =>
    res.json({ uri: generateURI(getNode(req)) }),
  );
  app.patch("/api/nodes/:id", (req, res) => {
    const n = getNode(req);
    const x = nodeEditSchema.parse(req.body);
    if (x.collection_ids) requireCollections(x.collection_ids);
    const e = editConfig(n, x.normalized_config);
    generateURI(e);
    if (getNodeSemanticKey(e) !== getNodeSemanticKey(n))
      rejectNewGlobalDuplicates([e], n.group_id!, n.id);
    store.transaction(() => {
      store.updateNode(n.id, e, x.remark, x.tags, x.enabled);
      if (x.collection_ids) store.setCollections(n.id, x.collection_ids);
    });
    res.json(store.findNode(n.id));
  });
  app.post("/api/nodes/:id/reimport-preview", (req, res) => {
    const n = getNode(req),
      x = z.object({ uri: z.string().max(20000) }).parse(req.body);
    const e = parseURI(x.uri);
    res.json({
      envelope: e,
      diff: Object.keys({ ...n.normalized_config, ...e.normalized_config })
        .filter(
          (k) =>
            JSON.stringify(n.normalized_config[k]) !==
            JSON.stringify(e.normalized_config[k]),
        )
        .map((field) => ({
          field,
          old: n.normalized_config[field],
          new: e.normalized_config[field],
        })),
    });
  });
  app.post("/api/nodes/:id/reimport", (req, res) => {
    const n = getNode(req),
      x = z
        .object({ uri: z.string().max(20000), confirm: z.literal(true) })
        .parse(req.body);
    const e = parseURI(x.uri);
    if (getNodeSemanticKey(e) !== getNodeSemanticKey(n))
      rejectNewGlobalDuplicates([e], n.group_id!, n.id);
    store.updateNode(n.id, e, n.remark, n.tags, n.enabled);
    res.json(store.findNode(n.id));
  });
  app.post("/api/nodes/:id/restore", (req, res) => {
    const n = getNode(req);
    z.object({ confirm: z.literal(true) }).parse(req.body);
    const e = parseURI(n.original_uri);
    if (getNodeSemanticKey(e) !== getNodeSemanticKey(n))
      rejectNewGlobalDuplicates([e], n.group_id!, n.id);
    store.updateNode(n.id, e, n.remark, n.tags, n.enabled);
    res.json(store.findNode(n.id));
  });
  app.delete("/api/nodes/:id", (req, res) => {
    const n = getNode(req);
    z.object({ confirm: z.literal(true) }).parse(req.body);
    res.json(store.deleteGlobalNodes([n.id]));
  });
  app.post("/api/nodes/delete-impact", (req, res) => {
    const { node_ids } = z
      .object({
        node_ids: z
          .array(z.number().int().positive())
          .min(1)
          .max(1000)
          .refine((values) => new Set(values).size === values.length),
      })
      .parse(req.body);
    if (node_ids.some((nodeId) => !store.findNode(nodeId)))
      return fail(400, "NODE", "含不存在的节点");
    res.json(store.nodeDeleteImpact(node_ids));
  });
  app.post("/api/nodes/batch-delete", (req, res) => {
    const { node_ids } = z
      .object({
        node_ids: z
          .array(z.number().int().positive())
          .min(1)
          .max(1000)
          .refine((values) => new Set(values).size === values.length),
        confirm: z.literal(true),
      })
      .parse(req.body);
    const byId = new Map(store.nodes().map((node) => [node.id, node]));
    if (node_ids.some((nodeId) => !byId.has(nodeId)))
      return fail(400, "NODE", "含不存在的节点");
    res.json(store.deleteGlobalNodes(node_ids));
  });
  app.patch("/api/nodes/:id/enabled", (req, res) => {
    const n = getNode(req);
    const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body);
    store.setNodeEnabled(n.id, enabled);
    res.json(store.findNode(n.id));
  });
  const getProfile = (req: Request) =>
    store.get("SELECT * FROM subscriptions WHERE id=?", id(req)) ||
    fail(404, "NOT_FOUND", "订阅不存在");
  const localNodeId = (req: Request) =>
    z.coerce.number().int().positive().parse(req.params.localNodeId);
  const getLocalNode = (req: Request) => {
    getProfile(req);
    return (
      store.findLocalNode(id(req), localNodeId(req)) ||
      fail(404, "NOT_FOUND", "独立节点不存在")
    );
  };
  const localNodes = (subscriptionId: number, excludeId?: number) =>
    store
      .subscriptionEntries(subscriptionId)
      .filter(
        (entry) =>
          entry.source === "local" &&
          (excludeId === undefined || entry.node.id !== excludeId),
      )
      .map((entry) => entry.node);
  const rejectEntrySemanticDuplicates = (
    entries: ReturnType<typeof store.subscriptionEntries>,
  ) => {
    rejectGlobalGroupDuplicates(
      entries
        .filter((entry) => entry.source === "global")
        .map((entry) => entry.node),
    );
    rejectSemanticDuplicates(
      entries
        .filter((entry) => entry.source === "local")
        .map((entry) => entry.node),
    );
  };
  const tokenData = () => {
    const token = randomToken();
    return { hash: digest(token), cipher: encryptToken(token, key) };
  };
  app.get("/api/subscriptions", (_req, res) =>
    res.json(measure(res, "database", () => store.profiles())),
  );
  app.post("/api/subscriptions", (req, res) => {
    const x = profileSchema.parse(req.body),
      t = tokenData();
    const inserted = store.run(
      "INSERT INTO subscriptions(name,remark,token_hash,token_ciphertext,enabled,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
      x.name,
      x.remark,
      t.hash,
      t.cipher,
      Number(x.enabled),
      now(),
      now(),
    );
    res
      .status(201)
      .json(
        store.profile(
          store.get(
            "SELECT * FROM subscriptions WHERE id=?",
            Number(inserted.lastInsertRowid),
          )!,
        ),
      );
  });
  app.patch("/api/subscriptions/:id", (req, res) => {
    getProfile(req);
    const x = profileSchema.parse(req.body);
    store.run(
      "UPDATE subscriptions SET name=?,remark=?,enabled=?,updated_at=? WHERE id=?",
      x.name,
      x.remark,
      Number(x.enabled),
      now(),
      id(req),
    );
    res.json(store.profile(getProfile(req)));
  });
  app.delete("/api/subscriptions/:id", (req, res) => {
    getProfile(req);
    store.run("DELETE FROM subscriptions WHERE id=?", id(req));
    res.json({ ok: true });
  });
  app.get("/api/subscriptions/:id/entries", (req, res) => {
    getProfile(req);
    res.json(
      store.subscriptionEntries(id(req)).map((entry) => ({
        ...entry,
        node: {
          ...entry.node,
          semantic_key: getNodeSemanticKey(entry.node),
        },
      })),
    );
  });
  app.put("/api/subscriptions/:id/nodes", (req, res) => {
    getProfile(req);
    const { node_ids } = z
      .object({
        node_ids: z
          .array(z.number().int().positive())
          .max(1000)
          .refine((a) => new Set(a).size === a.length),
      })
      .parse(req.body);
    const byId = new Map(store.nodes().map((node) => [node.id, node]));
    if (node_ids.some((nodeId) => !byId.has(nodeId)))
      return fail(400, "NODE", "含不存在的节点");
    const selected = node_ids.map((nodeId) => byId.get(nodeId)!);
    rejectGlobalGroupDuplicates(selected);
    store.assign(id(req), node_ids);
    res.json(store.profile(getProfile(req)));
  });
  app.put("/api/subscriptions/:id/entries/order", (req, res) => {
    getProfile(req);
    const { entry_ids } = z
      .object({
        entry_ids: z
          .array(z.number().int().positive())
          .max(1300)
          .refine((values) => new Set(values).size === values.length),
      })
      .parse(req.body);
    const existing = store
      .subscriptionEntries(id(req))
      .map((entry) => entry.id);
    if (
      entry_ids.length !== existing.length ||
      entry_ids.some((entryId) => !existing.includes(entryId))
    )
      return fail(400, "ENTRY_ORDER", "节点顺序必须包含当前订阅的全部节点");
    rejectEntrySemanticDuplicates(store.subscriptionEntries(id(req)));
    store.reorderEntries(id(req), entry_ids);
    res.json(store.subscriptionEntries(id(req)));
  });
  app.put("/api/subscriptions/:id/entries", (req, res) => {
    const subscriptionId = id(req);
    getProfile(req);
    const { entry_ids } = z
      .object({
        entry_ids: z
          .array(z.number().int().positive())
          .max(1300)
          .refine((values) => new Set(values).size === values.length),
      })
      .parse(req.body);
    const current = store.subscriptionEntries(subscriptionId);
    const currentIds = new Set(current.map((entry) => entry.id));
    if (entry_ids.some((entryId) => !currentIds.has(entryId)))
      return fail(400, "ENTRY_SET", "节点列表包含不属于当前订阅的记录");
    const retained = new Set(entry_ids);
    rejectEntrySemanticDuplicates(
      current.filter((entry) => retained.has(entry.id)),
    );
    store.replaceSubscriptionEntries(subscriptionId, entry_ids);
    res.json(store.subscriptionEntries(subscriptionId));
  });
  app.delete("/api/subscriptions/:id/entries/:entryId", (req, res) => {
    getProfile(req);
    const entryId = z.coerce
      .number()
      .int()
      .positive()
      .parse(req.params.entryId);
    if (
      !store.subscriptionEntries(id(req)).some((entry) => entry.id === entryId)
    )
      return fail(404, "NOT_FOUND", "订阅节点不存在");
    store.deleteEntry(id(req), entryId);
    res.json({ ok: true });
  });
  app.post("/api/subscriptions/:id/local-nodes/preview", (req, res) => {
    getProfile(req);
    const { text } = z
      .object({ text: z.string().min(1).max(200000) })
      .parse(req.body);
    if (text.split("\n").length > 300)
      return fail(400, "LIMIT", "每批最多 300 行");
    res.json(preview(text, localNodes(id(req))));
  });
  app.post("/api/subscriptions/:id/local-nodes/import", (req, res) => {
    getProfile(req);
    const { items } = z
      .object({
        items: z
          .array(
            z.object({
              uri: z.string().max(20000),
              name: z.string().min(1).max(200).optional(),
            }),
          )
          .min(1)
          .max(300),
      })
      .parse(req.body);
    const parsed = items.map((item) => {
      const envelope = parseURI(item.uri);
      if (item.name) envelope.normalized_config.name = item.name;
      return envelope;
    });
    rejectSemanticDuplicates([...localNodes(id(req)), ...parsed]);
    const created = store.addLocalNodes(id(req), parsed);
    res.status(201).json(
      created.map(({ entryId, localNodeId }) => ({
        entry_id: entryId,
        node: store.findLocalNode(id(req), localNodeId),
      })),
    );
  });
  app.get("/api/subscriptions/:id/local-nodes/:localNodeId/uri", (req, res) =>
    res.json({ uri: generateURI(getLocalNode(req)) }),
  );
  app.patch("/api/subscriptions/:id/local-nodes/:localNodeId", (req, res) => {
    const node = getLocalNode(req);
    const input = nodeEditSchema.parse(req.body);
    const envelope = editConfig(node, input.normalized_config);
    generateURI(envelope);
    const others = localNodes(id(req), localNodeId(req));
    rejectSemanticDuplicates([...others, envelope]);
    store.updateLocalNode(
      id(req),
      localNodeId(req),
      envelope,
      input.remark,
      input.enabled,
    );
    res.json(store.findLocalNode(id(req), localNodeId(req)));
  });
  app.post(
    "/api/subscriptions/:id/local-nodes/:localNodeId/reimport-preview",
    (req, res) => {
      const node = getLocalNode(req);
      const input = z.object({ uri: z.string().max(20000) }).parse(req.body);
      const envelope = parseURI(input.uri);
      res.json({
        envelope,
        diff: Object.keys({
          ...node.normalized_config,
          ...envelope.normalized_config,
        })
          .filter(
            (field) =>
              JSON.stringify(node.normalized_config[field]) !==
              JSON.stringify(envelope.normalized_config[field]),
          )
          .map((field) => ({
            field,
            old: node.normalized_config[field],
            new: envelope.normalized_config[field],
          })),
      });
    },
  );
  app.post(
    "/api/subscriptions/:id/local-nodes/:localNodeId/reimport",
    (req, res) => {
      const node = getLocalNode(req);
      const input = z
        .object({ uri: z.string().max(20000), confirm: z.literal(true) })
        .parse(req.body);
      const envelope = parseURI(input.uri);
      const others = localNodes(id(req), localNodeId(req));
      rejectSemanticDuplicates([...others, envelope]);
      store.updateLocalNode(
        id(req),
        localNodeId(req),
        envelope,
        node.remark,
        node.enabled,
      );
      res.json(store.findLocalNode(id(req), localNodeId(req)));
    },
  );
  app.post(
    "/api/subscriptions/:id/local-nodes/:localNodeId/restore",
    (req, res) => {
      const node = getLocalNode(req);
      z.object({ confirm: z.literal(true) }).parse(req.body);
      const envelope = parseURI(node.original_uri);
      const others = localNodes(id(req), localNodeId(req));
      rejectSemanticDuplicates([...others, envelope]);
      store.updateLocalNode(
        id(req),
        localNodeId(req),
        envelope,
        node.remark,
        node.enabled,
      );
      res.json(store.findLocalNode(id(req), localNodeId(req)));
    },
  );
  app.post("/api/subscriptions/:id/rotate", (req, res) => {
    getProfile(req);
    const t = tokenData();
    store.run(
      "UPDATE subscriptions SET token_hash=?,token_ciphertext=?,updated_at=? WHERE id=?",
      t.hash,
      t.cipher,
      now(),
      id(req),
    );
    res.json({ ok: true });
  });
  app.get("/api/subscriptions/:id/url", (req, res) => {
    const p = getProfile(req);
    const token = decryptToken(String(p.token_ciphertext), key);
    res.json({ url: buildSubscriptionUrl(token) });
  });
  app.get("/api/subscriptions/:id/clients", (req, res) => {
    const subscription = getProfile(req);
    const token = decryptToken(String(subscription.token_ciphertext), key);
    const entries = store.subscriptionEntries(Number(subscription.id));
    const results = new Map(
      [...new Set(clientProfiles.map((profile) => profile.family))].map(
        (family) => [family, renderClient(entries, family)],
      ),
    );
    res.json({
      legacy_url: buildSubscriptionUrl(token),
      smart_url: `${subscriptionBase()}/smart/${token}`,
      profiles: clientProfiles.map((profile) => ({
        ...profile,
        url: `${subscriptionBase()}/client/${profile.id}/${token}`,
        counts: results.get(profile.family)!.counts,
        diagnostics: results.get(profile.family)!.diagnostics,
      })),
    });
  });
  const render = (
    entries: ReturnType<typeof store.subscriptionEntries>,
    format: string,
  ) => {
    const seen = new Map<string, (typeof entries)[number]>();
    const emittedEntries: typeof entries = [];
    const suppressed: {
      node: (typeof entries)[number];
      duplicateOf: (typeof entries)[number];
    }[] = [];
    for (const entry of entries) {
      const namespace =
        entry.source === "global" ? `global:${entry.node.group_id}` : "local";
      const key = `${namespace}:${getNodeSemanticKey(entry.node)}`;
      const first = seen.get(key);
      if (first) suppressed.push({ node: entry, duplicateOf: first });
      else {
        seen.set(key, entry);
        emittedEntries.push(entry);
      }
    }
    const emitted = emittedEntries.map((entry) => entry.node);
    return {
      body:
        format === "raw"
          ? generateUniversalUriLines(emitted)
          : generateUniversalBase64Subscription(emitted),
      contentType: "text/plain; charset=utf-8",
      mode: format === "raw" ? "raw" : "universal-base64",
      emitted,
      suppressed,
    };
  };
  app.get("/api/subscriptions/:id/preview", (req, res) => {
    const p = getProfile(req);
    const f = z
      .enum(["auto", "raw", "v2ray", "shadowrocket"])
      .parse(req.query.format || "auto");
    const selectedEntries = store.subscriptionEntries(Number(p.id));
    const selectedNodes = selectedEntries.map((entry) => entry.node);
    const output = render(
      selectedEntries.filter((entry) => entry.node.enabled),
      f,
    );
    const globalByGroup = new Map<number, typeof selectedEntries>();
    for (const entry of selectedEntries.filter(
      (item) => item.source === "global",
    )) {
      const groupId = Number(entry.node.group_id);
      globalByGroup.set(groupId, [
        ...(globalByGroup.get(groupId) || []),
        entry,
      ]);
    }
    const duplicateGroups = [
      ...[...globalByGroup.values()].flatMap((entries) =>
        findSemanticDuplicateGroups(entries.map((entry) => entry.node)),
      ),
      ...findSemanticDuplicateGroups(
        selectedEntries
          .filter((entry) => entry.source === "local")
          .map((entry) => entry.node),
      ),
    ];
    res.json({
      body: output.body,
      contentType: output.contentType,
      mode: output.mode,
      decoded: generateUniversalUriLines(output.emitted),
      selected_node_count: selectedNodes.length,
      emitted_node_count: output.emitted.length,
      suppressed_duplicate_count: output.suppressed.length,
      duplicate_groups: duplicateGroups.map(({ nodes: group }) =>
        group.map((node) => ({
          node_id: node.id,
          name: node.name,
          protocol: node.protocol,
        })),
      ),
      nodes: output.emitted.map((node) => ({
        name: node.normalized_config.name,
        protocol: node.normalized_config.type,
      })),
    });
  });
  app.get("/api/dashboard", (_req, res) => {
    const nodes = store.nodes(),
      subs = store.profiles();
    res.json({
      nodes: nodes.length,
      enabled_nodes: nodes.filter((n) => n.enabled).length,
      subscriptions: subs.length,
      protocols: Object.fromEntries(
        ["vless", "vmess", "trojan", "ss", "hysteria2", "tuic"].map((p) => [
          p,
          nodes.filter((n) => n.protocol === p).length,
        ]),
      ),
      recent: [
        ...nodes.map((n) => ({ kind: "节点", name: n.name, at: n.updated_at })),
        ...subs.map((s) => ({ kind: "订阅", name: s.name, at: s.updated_at })),
      ]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 8),
    });
  });
  const publicSettings = () => {
    const settings = store.settings();
    return {
      site_name: String(settings.site_name || "dx-dy"),
      admin_base_url: options.adminBase,
      subscription_base_url: String(settings.subscription_base_url),
      default_format: String(settings.default_format || "v2ray"),
    };
  };
  app.get("/api/settings", (_req, res) =>
    res.json(measure(res, "database", publicSettings)),
  );
  app.put("/api/settings", (req, res) => {
    const x = z
      .object({
        site_name: z.string().min(1).max(80),
        default_format: z.enum(["raw", "v2ray", "shadowrocket"]),
        subscription_base_url: z.string().min(1).max(2048),
      })
      .parse(req.body);
    const nextBase = normalizeSubscriptionBase(
      x.subscription_base_url,
      !options.secure,
    );
    const previousHost = new URL(subscriptionBase()).host;
    store.transaction(() => {
      store.set("site_name", x.site_name);
      store.set("default_format", x.default_format);
    });
    const { nextHost } = setSubscriptionBase(store, nextBase, !options.secure);
    if (previousHost !== nextHost)
      console.info(
        JSON.stringify({
          event: "subscription_base_url_changed",
          old_host: previousHost,
          new_host: nextHost,
        }),
      );
    res.json({
      ok: true,
      subscription_base_url: nextBase,
    });
  });
  app.get(
    "/s/:token",
    limiter(options.subscriptionLimit ?? 300),
    (req, res) => {
      const token = String(req.params.token);
      if (!/^[A-Za-z0-9_-]{43}$/.test(token))
        return fail(404, "NOT_FOUND", "订阅不可用");
      const p = store.get(
        "SELECT * FROM subscriptions WHERE token_hash=? AND enabled=1",
        digest(token),
      );
      if (!p) return fail(404, "NOT_FOUND", "订阅不可用");
      const format = z
        .enum(["auto", "raw", "v2ray", "shadowrocket"])
        .parse(req.query.format || "auto");
      const selected = store
        .subscriptionEntries(Number(p.id))
        .filter((entry) => entry.node.enabled);
      const output = render(selected, format);
      if (output.suppressed.length)
        console.warn(
          JSON.stringify({
            event: "subscription_semantic_dedupe",
            subscription_id: Number(p.id),
            selected: selected.length,
            emitted: output.emitted.length,
            semantic_duplicates: output.suppressed.length,
          }),
        );
      res
        .set("Content-Type", output.contentType)
        .set("X-Subscription-Format", output.mode)
        .send(output.body);
    },
  );
  const clientSubscription =
    (explicit: boolean) => (req: Request, res: Response) => {
      if (!explicit) res.vary("User-Agent");
      const token = String(req.params.token);
      if (!/^[A-Za-z0-9_-]{43}$/.test(token))
        return fail(404, "NOT_FOUND", "订阅不可用");
      const subscription = store.get(
        "SELECT id FROM subscriptions WHERE token_hash=? AND enabled=1",
        digest(token),
      );
      if (!subscription) return fail(404, "NOT_FOUND", "订阅不可用");
      const profile = explicit
        ? clientProfiles.find((item) => item.id === String(req.params.profile))
        : detectClient(req.get("User-Agent") || "");
      if (!profile) return fail(404, "CLIENT_PROFILE", "客户端配置不存在");
      const entries = store.subscriptionEntries(Number(subscription.id));
      const output = renderClient(entries, profile.family);
      res
        .set("X-Subscription-Client", profile.id)
        .set("X-Subscription-Format", profile.family)
        .set("X-Subscription-Total", String(output.counts.total))
        .set("X-Subscription-Rendered", String(output.counts.rendered))
        .set("X-Subscription-Skipped", String(output.counts.skipped))
        .set("X-Subscription-Lossy", String(output.counts.lossy));
      if (!output.available)
        return fail(
          422,
          "NO_COMPATIBLE_NODES",
          "没有可输出的兼容节点；请在多客户端预览中查看诊断",
        );
      res.type(output.contentType).send(output.body);
    };
  app.get(
    "/smart/:token",
    limiter(options.subscriptionLimit ?? 300),
    clientSubscription(false),
  );
  app.get(
    "/client/:profile/:token",
    limiter(options.subscriptionLimit ?? 300),
    clientSubscription(true),
  );
  app.use("/api", (_req, _res, next) =>
    next(new ApiError(404, "NOT_FOUND", "接口不存在")),
  );
  // Network users can obtain Corresponding Source without authenticating.
  if (existsSync(path.resolve("dist/source.tar.gz")))
    app.get("/source.tar.gz", (_req, res) =>
      res.download(
        path.resolve("dist/source.tar.gz"),
        "dx-dy-0.3.10-source.tar.gz",
      ),
    );
  const web = options.webDir || path.resolve("dist/web");
  if (existsSync(web)) {
    app.use(express.static(web, { index: false }));
    app.get("/{*path}", (_req, res) =>
      res.sendFile(path.join(web, "index.html")),
    );
  }
  app.use(
    (
      originalError: unknown,
      _req: Request,
      res: Response,
      _next: NextFunction,
    ) => {
      const error =
        originalError instanceof GroupDeleteConfirmationRequired
          ? new ApiError(
              409,
              "GROUP_DELETE_CONFIRMATION_REQUIRED",
              "分组包含节点，请确认删除分组及其全部节点",
            )
          : originalError instanceof NodeDeleteConflict
            ? new ApiError(
                409,
                "REFERENCE_INCONSISTENCY",
                "订阅节点关系不一致，删除已全部回滚；请先检查数据完整性",
              )
            : originalError;
      const known = error instanceof ApiError;
      const invalid = error instanceof ZodError;
      const status = known ? error.status : invalid ? 400 : 500;
      // Never log request URLs, bodies or upstream exception messages.
      if (status === 500)
        console.error(
          JSON.stringify({ event: "request_error", code: "INTERNAL" }),
        );
      res.status(status).json({
        error: {
          code: known ? error.code : invalid ? "VALIDATION" : "INTERNAL",
          message: known
            ? error.message
            : invalid
              ? "输入参数不合法"
              : "操作失败，请检查输入或稍后重试",
          ...(known && error.details !== undefined
            ? { details: error.details }
            : {}),
        },
      });
    },
  );
  return { app, store };
}
