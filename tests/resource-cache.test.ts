import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  StaleResourceError,
  clearProtectedResources,
  fetchProtectedResource,
  invalidateForMutation,
  invalidateProtectedResources,
  readProtectedResource,
  resourceKeys,
  writeProtectedResource,
} from "../apps/web/src/resourceCache";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
};

const seed = async <T>(key: string, value: T) =>
  fetchProtectedResource(key, async () => value);

beforeEach(() => clearProtectedResources());

describe("protected resource cache", () => {
  it("reuses a warm value and shares the same in-flight promise", async () => {
    const request = deferred<number>();
    const load = vi.fn(async () => request.promise);
    const first = fetchProtectedResource("resource", load);
    const second = fetchProtectedResource("resource", load);

    expect(second).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);
    request.resolve(7);
    await expect(first).resolves.toBe(7);
    await expect(fetchProtectedResource("resource", load)).resolves.toBe(7);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does not let an invalidated response populate the cache", async () => {
    const request = deferred<number>();
    const first = fetchProtectedResource(
      "resource",
      async () => request.promise,
    );
    invalidateProtectedResources("resource");
    request.resolve(1);

    await expect(first).rejects.toBeInstanceOf(StaleResourceError);
    expect(readProtectedResource("resource")).toBeUndefined();
    await expect(
      fetchProtectedResource("resource", async () => 2),
    ).resolves.toBe(2);
  });

  it("commits an authoritative mutation result at the current revision", async () => {
    const request = deferred<number[]>();
    const pending = fetchProtectedResource(
      resourceKeys.nodes,
      async () => request.promise,
    );
    invalidateForMutation("/nodes/import", "POST");
    writeProtectedResource(resourceKeys.nodes, [9]);
    request.resolve([1]);

    await expect(pending).rejects.toBeInstanceOf(StaleResourceError);
    expect(readProtectedResource(resourceKeys.nodes)).toEqual([9]);
  });

  it("clears values and rejects old-session responses", async () => {
    await seed(resourceKeys.nodes, [{ id: 1 }]);
    const request = deferred<number>();
    const pending = fetchProtectedResource("slow", async () => request.promise);
    clearProtectedResources();
    request.resolve(3);

    expect(readProtectedResource(resourceKeys.nodes)).toBeUndefined();
    await expect(pending).rejects.toBeInstanceOf(StaleResourceError);
  });

  it("isolates entries and client profiles by internal subscription id", async () => {
    await seed(resourceKeys.subscriptionEntries(1), ["one"]);
    await seed(resourceKeys.subscriptionEntries(2), ["two"]);
    await seed(resourceKeys.clientProfiles(1), { id: 1 });
    await seed(resourceKeys.clientProfiles(2), { id: 2 });

    invalidateForMutation("/subscriptions/1/entries", "PUT");

    expect(
      readProtectedResource(resourceKeys.subscriptionEntries(1)),
    ).toBeUndefined();
    expect(
      readProtectedResource(resourceKeys.clientProfiles(1)),
    ).toBeUndefined();
    expect(readProtectedResource(resourceKeys.subscriptionEntries(2))).toEqual([
      "two",
    ]);
    expect(readProtectedResource(resourceKeys.clientProfiles(2))).toEqual({
      id: 2,
    });
  });

  it("keeps read-only preview POST requests from invalidating data", async () => {
    await seed(resourceKeys.nodes, [1]);
    await seed(resourceKeys.subscriptionEntries(4), [2]);
    await seed(resourceKeys.clientProfiles(4), { value: 3 });

    invalidateForMutation("/nodes/preview", "POST");
    invalidateForMutation("/subscriptions/4/local-nodes/preview", "POST");
    invalidateForMutation(
      "/subscriptions/4/local-nodes/8/reimport-preview",
      "POST",
    );

    expect(readProtectedResource(resourceKeys.nodes)).toEqual([1]);
    expect(readProtectedResource(resourceKeys.subscriptionEntries(4))).toEqual([
      2,
    ]);
    expect(readProtectedResource(resourceKeys.clientProfiles(4))).toEqual({
      value: 3,
    });
  });

  it("invalidates only resources affected by representative mutations", async () => {
    const keys = [
      resourceKeys.nodes,
      resourceKeys.groups,
      resourceKeys.subscriptions,
      resourceKeys.settings,
      resourceKeys.subscriptionEntries(1),
      resourceKeys.clientProfiles(1),
      resourceKeys.subscriptionEntries(2),
      resourceKeys.clientProfiles(2),
    ];
    const seedAll = async () => {
      clearProtectedResources();
      await Promise.all(keys.map((key) => seed(key, key)));
    };

    await seedAll();
    invalidateForMutation("/nodes/import", "POST");
    expect(readProtectedResource(resourceKeys.nodes)).toBeUndefined();
    expect(readProtectedResource(resourceKeys.groups)).toBeUndefined();
    expect(readProtectedResource(resourceKeys.subscriptions)).toBeTruthy();
    expect(
      readProtectedResource(resourceKeys.subscriptionEntries(1)),
    ).toBeTruthy();

    await seedAll();
    invalidateForMutation("/nodes/9", "PATCH");
    expect(readProtectedResource(resourceKeys.nodes)).toBeUndefined();
    expect(
      readProtectedResource(resourceKeys.subscriptionEntries(1)),
    ).toBeUndefined();
    expect(
      readProtectedResource(resourceKeys.clientProfiles(2)),
    ).toBeUndefined();
    expect(readProtectedResource(resourceKeys.subscriptions)).toBeTruthy();

    await seedAll();
    invalidateForMutation("/node-groups/3", "DELETE");
    expect(readProtectedResource(resourceKeys.nodes)).toBeUndefined();
    expect(readProtectedResource(resourceKeys.groups)).toBeUndefined();
    expect(readProtectedResource(resourceKeys.subscriptions)).toBeUndefined();
    expect(
      readProtectedResource(resourceKeys.subscriptionEntries(1)),
    ).toBeUndefined();

    await seedAll();
    invalidateForMutation("/subscriptions/1/rotate", "POST");
    expect(readProtectedResource(resourceKeys.subscriptions)).toBeUndefined();
    expect(
      readProtectedResource(resourceKeys.clientProfiles(1)),
    ).toBeUndefined();
    expect(
      readProtectedResource(resourceKeys.subscriptionEntries(1)),
    ).toBeTruthy();
    expect(readProtectedResource(resourceKeys.clientProfiles(2))).toBeTruthy();

    await seedAll();
    invalidateForMutation("/settings", "PUT");
    expect(readProtectedResource(resourceKeys.settings)).toBeUndefined();
    expect(
      readProtectedResource(resourceKeys.clientProfiles(1)),
    ).toBeUndefined();
    expect(
      readProtectedResource(resourceKeys.clientProfiles(2)),
    ).toBeUndefined();
    expect(readProtectedResource(resourceKeys.nodes)).toBeTruthy();
  });

  it("uses keys that contain no credential or public URL material", () => {
    const keys = [
      ...Object.values(resourceKeys).filter(
        (value) => typeof value === "string",
      ),
      resourceKeys.subscriptionEntries(42),
      resourceKeys.clientProfiles(42),
    ];
    for (const key of keys) {
      expect(key).not.toMatch(/token|password|cookie|https?:|master/i);
    }
  });
});
