export const resourceKeys = {
  nodes: "workspace:nodes",
  subscriptions: "workspace:subscriptions",
  settings: "workspace:settings",
  groups: "workspace:groups",
  subscriptionEntries: (subscriptionId: number) =>
    `subscription:${subscriptionId}:entries`,
  clientProfiles: (subscriptionId: number) =>
    `subscription:${subscriptionId}:clients`,
} as const;

type CacheEntry = {
  revision: number;
  value: unknown;
};
type InFlightEntry = {
  controller: AbortController;
  promise: Promise<unknown>;
  revision: number;
  session: number;
};

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, InFlightEntry>();
const revisions = new Map<string, number>();
let session = 0;

const revision = (key: string) => revisions.get(key) ?? 0;

export class StaleResourceError extends Error {
  constructor() {
    super("受保护数据请求已失效");
    this.name = "StaleResourceError";
  }
}

export function isResourceCancellation(error: unknown) {
  return (
    error instanceof StaleResourceError ||
    (error instanceof Error &&
      (error.name === "AbortError" ||
        ("code" in error && error.code === "ABORTED")))
  );
}

export function readProtectedResource<T>(key: string): T | undefined {
  const entry = cache.get(key);
  return entry && entry.revision === revision(key)
    ? (entry.value as T)
    : undefined;
}

export function writeProtectedResource<T>(key: string, value: T) {
  inFlight.get(key)?.controller.abort();
  inFlight.delete(key);
  cache.set(key, { revision: revision(key), value });
}

export function fetchProtectedResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const cached = readProtectedResource<T>(key);
  if (cached !== undefined) return Promise.resolve(cached);
  const pending = inFlight.get(key);
  if (pending) return pending.promise as Promise<T>;

  const requestSession = session;
  const requestRevision = revision(key);
  const controller = new AbortController();
  const promise = load(controller.signal)
    .then((value) => {
      if (
        requestSession !== session ||
        requestRevision !== revision(key) ||
        controller.signal.aborted
      )
        throw new StaleResourceError();
      cache.set(key, { revision: requestRevision, value });
      return value;
    })
    .finally(() => {
      if (inFlight.get(key)?.promise === promise) inFlight.delete(key);
    });
  inFlight.set(key, {
    controller,
    promise,
    revision: requestRevision,
    session: requestSession,
  });
  return promise;
}

export function invalidateProtectedResources(
  match: string | ((key: string) => boolean),
) {
  const matches =
    typeof match === "string" ? (key: string) => key === match : match;
  const keys = new Set([
    ...cache.keys(),
    ...inFlight.keys(),
    ...revisions.keys(),
  ]);
  for (const key of keys) {
    if (!matches(key)) continue;
    revisions.set(key, revision(key) + 1);
    cache.delete(key);
    inFlight.get(key)?.controller.abort();
    inFlight.delete(key);
  }
}

export function clearProtectedResources() {
  session += 1;
  for (const request of inFlight.values()) request.controller.abort();
  inFlight.clear();
  cache.clear();
  revisions.clear();
}

const subscriptionIdFrom = (url: string) => {
  const match = /^\/subscriptions\/(\d+)(?:\/|$)/.exec(url);
  return match ? Number(match[1]) : null;
};
const invalidateAllSubscriptionDetails = () =>
  invalidateProtectedResources((key) => key.startsWith("subscription:"));
const invalidateSubscriptionDetails = (subscriptionId: number) => {
  invalidateProtectedResources(
    resourceKeys.subscriptionEntries(subscriptionId),
  );
  invalidateProtectedResources(resourceKeys.clientProfiles(subscriptionId));
};

export function invalidateForMutation(url: string, method: string) {
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return;
  if (url === "/auth/logout" || url === "/auth/password") {
    clearProtectedResources();
    return;
  }
  if (
    url === "/nodes/preview" ||
    url === "/nodes/delete-impact" ||
    /^\/nodes\/\d+\/reimport-preview$/.test(url) ||
    /^\/subscriptions\/\d+\/(?:preview|local-nodes\/preview)$/.test(url) ||
    /^\/subscriptions\/\d+\/local-nodes\/\d+\/reimport-preview$/.test(url)
  )
    return;

  if (url === "/nodes/import" || /^\/node-groups\/\d+\/copy$/.test(url)) {
    invalidateProtectedResources(resourceKeys.nodes);
    invalidateProtectedResources(resourceKeys.groups);
    return;
  }
  if (
    /^\/nodes\/\d+(?:\/(?:reimport|restore|enabled))?$/.test(url) &&
    method !== "DELETE"
  ) {
    invalidateProtectedResources(resourceKeys.nodes);
    invalidateAllSubscriptionDetails();
    return;
  }
  if (
    url === "/nodes/batch-delete" ||
    (method === "DELETE" && /^\/nodes\/\d+$/.test(url))
  ) {
    invalidateProtectedResources(resourceKeys.nodes);
    invalidateProtectedResources(resourceKeys.groups);
    invalidateProtectedResources(resourceKeys.subscriptions);
    invalidateAllSubscriptionDetails();
    return;
  }
  if (/^\/node-groups(?:\/\d+)?$/.test(url)) {
    invalidateProtectedResources(resourceKeys.groups);
    invalidateProtectedResources(resourceKeys.nodes);
    if (method === "PATCH") invalidateAllSubscriptionDetails();
    if (method === "DELETE") {
      invalidateProtectedResources(resourceKeys.subscriptions);
      invalidateAllSubscriptionDetails();
    }
    return;
  }
  if (url === "/subscriptions") {
    invalidateProtectedResources(resourceKeys.subscriptions);
    return;
  }
  const subscriptionId = subscriptionIdFrom(url);
  if (subscriptionId !== null) {
    invalidateProtectedResources(resourceKeys.subscriptions);
    if (method === "DELETE") invalidateSubscriptionDetails(subscriptionId);
    else if (/\/rotate$/.test(url))
      invalidateProtectedResources(resourceKeys.clientProfiles(subscriptionId));
    else if (/\/(?:nodes|entries|local-nodes)(?:\/|$)/.test(url))
      invalidateSubscriptionDetails(subscriptionId);
    return;
  }
  if (url === "/settings") {
    invalidateProtectedResources(resourceKeys.settings);
    invalidateProtectedResources((key) => key.endsWith(":clients"));
  }
}
