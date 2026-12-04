import { afterEach, describe, expect, it } from "vitest";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Store } from "../apps/api/src/db";
import { encryptToken, digest } from "../apps/api/src/security";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true });
});
function temp() {
  const root = mkdtempSync("/tmp/dxdy-ops-test-");
  roots.push(root);
  return root;
}
function executable(file: string, body: string) {
  writeFileSync(file, `#!/usr/bin/env bash\nset -eu\n${body}\n`);
  chmodSync(file, 0o755);
}

function freshInstall(
  osId: string,
  osVersion: string,
  arch: string,
  dual: boolean,
  existingCaddyfile?: string,
) {
  const root = temp();
  const osRelease = path.join(root, "os-release");
  const password = path.join(root, "password");
  writeFileSync(osRelease, `ID=${osId}\nVERSION_ID="${osVersion}"\n`);
  writeFileSync(password, "Synthetic-installer-password-123!\n", {
    mode: 0o600,
  });
  if (existingCaddyfile !== undefined) {
    mkdirSync(path.join(root, "etc/caddy"), { recursive: true });
    writeFileSync(path.join(root, "etc/caddy/Caddyfile"), existingCaddyfile);
  }
  const result = spawnSync("bash", ["install.sh"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DXDY_TEST_MODE: "1",
      DXDY_ROOT_PREFIX: root,
      DXDY_OS_RELEASE_FILE: osRelease,
      DXDY_ARCH: arch,
      DXDY_ADMIN_DOMAIN: "panel.example.com",
      DXDY_SUBSCRIPTION_DOMAIN: dual ? "sub.example.com" : "panel.example.com",
      DXDY_ADMIN_USERNAME: "operator",
      DXDY_ADMIN_PASSWORD_FILE: password,
    },
    encoding: "utf8",
  });
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  return root;
}

function singleFileFixture(
  managerDelivery: "asset" | "corrupt" | "fail" = "asset",
  runtimeFails = false,
) {
  const root = temp();
  const assets = path.join(root, "assets");
  const packageRoot = path.join(root, "package", "dx-dy-0.3.10-linux-amd64");
  const script = path.join(root, "install.sh");
  const password = path.join(root, "password");
  const bin = path.join(root, "bin");
  const installedManager = path.join(root, "usr/local/bin/dx-dy");
  const manager =
    "#!/usr/bin/env bash\nif [[ \"${1:-}\" == version ]]; then printf 'dx-dy 0.3.10\\n'; else printf 'release-manager\\n'; fi\n";
  mkdirSync(path.join(packageRoot, "runtime/bin"), { recursive: true });
  mkdirSync(path.join(packageRoot, "app/dist"), { recursive: true });
  mkdirSync(assets);
  mkdirSync(bin);
  executable(
    path.join(packageRoot, "runtime/bin/node"),
    runtimeFails ? "exit 86" : "exit 0",
  );
  writeFileSync(path.join(packageRoot, "app/dist/server.mjs"), "");
  writeFileSync(
    path.join(packageRoot, "dx-dy.service"),
    "[Service]\nUser=dx-dy\nExecStart=/opt/dx-dy/current/runtime/bin/node /opt/dx-dy/current/app/dist/server.mjs\n",
  );
  writeFileSync(
    path.join(packageRoot, "Caddyfile.single"),
    "__ADMIN_DOMAIN__ { reverse_proxy 127.0.0.1:__INTERNAL_PORT__ }\n",
  );
  writeFileSync(
    path.join(packageRoot, "Caddyfile.dual"),
    "__ADMIN_DOMAIN__ { reverse_proxy 127.0.0.1:__INTERNAL_PORT__ }\n__SUBSCRIPTION_DOMAIN__ { respond 404 }\n",
  );
  writeFileSync(
    path.join(packageRoot, "RELEASE.json"),
    `{ "version":"0.3.10", "release_model":"native-systemd", "architecture":"amd64", "git_commit":"${"a".repeat(40)}" }\n`,
  );
  const artifact = "dx-dy-0.3.10-linux-amd64.tar.gz";
  expect(
    spawnSync("tar", [
      "-czf",
      path.join(assets, artifact),
      "-C",
      path.dirname(packageRoot),
      path.basename(packageRoot),
    ]).status,
  ).toBe(0);
  const hash = (content: string | Buffer) =>
    createHash("sha256").update(content).digest("hex");
  writeFileSync(
    path.join(assets, "release-manifest.json"),
    JSON.stringify({
      version: "0.3.10",
      repository: "torr9522/dx-dy",
      git_commit: "a".repeat(40),
      release_model: "native-systemd",
      architectures: ["amd64", "arm64"],
      artifacts: [
        {
          name: artifact,
          architecture: "amd64",
          sha256: hash(readFileSync(path.join(assets, artifact))),
        },
      ],
      manager_asset: "dx-dy",
      manager_sha256: hash(manager),
    }),
  );
  if (managerDelivery === "asset")
    writeFileSync(path.join(assets, "dx-dy"), manager);
  else {
    executable(
      path.join(bin, "curl"),
      `target=""
while [[ $# -gt 0 ]]; do
  if [[ "$1" == -o ]]; then target="$2"; shift 2; else shift; fi
done
mkdir -p "$(dirname "$DXDY_EXISTING_MANAGER")"
printf '#!/bin/sh\\necho existing-manager\\n' >"$DXDY_EXISTING_MANAGER"
if [[ "$DXDY_CURL_BEHAVIOR" == fail ]]; then exit 22; fi
printf '#!/bin/sh\\necho corrupted-manager\\n' >"$target"`,
    );
  }
  writeFileSync(script, readFileSync("install.sh"));
  chmodSync(script, 0o755);
  writeFileSync(path.join(root, "os-release"), 'ID=debian\nVERSION_ID="12"\n');
  writeFileSync(password, "Synthetic-installer-password-123!\n", {
    mode: 0o600,
  });
  return {
    root,
    assets,
    script,
    password,
    bin,
    installedManager,
    manager,
    managerDelivery,
  };
}

function runSingleFile(
  fixture: ReturnType<typeof singleFileFixture>,
  processSubstitution = false,
) {
  const args = processSubstitution
    ? ["-c", 'bash <(/bin/cat "$1")', "dx-dy-installer", fixture.script]
    : [fixture.script];
  return spawnSync("bash", args, {
    cwd: fixture.root,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${fixture.bin}:${process.env.PATH}`,
      DXDY_TEST_MODE: "1",
      DXDY_TEST_REAL_ARTIFACT: "1",
      DXDY_ROOT_PREFIX: fixture.root,
      DXDY_OS_RELEASE_FILE: path.join(fixture.root, "os-release"),
      DXDY_ARCH: "amd64",
      DXDY_ASSET_DIR: fixture.assets,
      DXDY_ADMIN_DOMAIN: "panel.example.com",
      DXDY_SUBSCRIPTION_DOMAIN: "panel.example.com",
      DXDY_ADMIN_USERNAME: "operator",
      DXDY_ADMIN_PASSWORD_FILE: fixture.password,
      DXDY_CURL_BEHAVIOR: fixture.managerDelivery,
      DXDY_EXISTING_MANAGER: fixture.installedManager,
    },
  });
}

function prepareInstalledManager(
  fixture: ReturnType<typeof singleFileFixture>,
) {
  const config = path.join(fixture.root, "etc/dx-dy");
  const install = path.join(fixture.root, "opt/dx-dy");
  mkdirSync(config, { recursive: true });
  mkdirSync(path.join(install, "releases/0.2.9"), { recursive: true });
  symlinkSync("releases/0.2.9", path.join(install, "current"));
  writeFileSync(
    path.join(config, "install.conf"),
    "DXDY_RELEASE_MODEL=native-systemd\n",
  );
  mkdirSync(path.dirname(fixture.installedManager), { recursive: true });
  executable(
    fixture.installedManager,
    "if [[ \"${1:-}\" == version ]]; then printf 'dx-dy 0.2.9\\n'; else printf 'old manager\\n'; fi",
  );
  return {
    old: readFileSync(fixture.installedManager),
    database: path.join(fixture.root, "var/lib/dx-dy/dx-dy.db"),
  };
}

function runManagerBootstrap(
  fixture: ReturnType<typeof singleFileFixture>,
  extra: NodeJS.ProcessEnv = {},
) {
  return spawnSync("bash", [fixture.script, "--bootstrap-manager"], {
    cwd: fixture.root,
    encoding: "utf8",
    env: {
      ...process.env,
      DXDY_TEST_MODE: "1",
      DXDY_ROOT_PREFIX: fixture.root,
      DXDY_ASSET_DIR: fixture.assets,
      ...extra,
    },
  });
}

function waitForExit(child: ReturnType<typeof spawn>) {
  return new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolve(code));
  });
}

describe("native installer", () => {
  it.each([
    ["debian", "12", "amd64"],
    ["debian", "12", "arm64"],
    ["ubuntu", "22.04", "amd64"],
    ["ubuntu", "22.04", "arm64"],
    ["ubuntu", "24.04", "amd64"],
    ["ubuntu", "24.04", "arm64"],
  ])("prepares %s %s %s without a container runtime", (osId, version, arch) => {
    const root = freshInstall(osId, version, arch, arch === "arm64");
    const config = readFileSync(
      path.join(root, "etc/dx-dy/install.conf"),
      "utf8",
    );
    const env = readFileSync(path.join(root, "etc/dx-dy/dx-dy.env"), "utf8");
    const unit = readFileSync(
      path.join(root, "etc/systemd/system/dx-dy.service"),
      "utf8",
    );
    const caddy = readFileSync(
      path.join(root, "etc/caddy/dx-dy.caddy"),
      "utf8",
    );
    expect(config).toContain("DXDY_VERSION=0.3.10");
    expect(config).toContain("DXDY_RELEASE_MODEL=native-systemd");
    expect(config).toContain(`DXDY_ARCH=${arch}`);
    expect(env).toContain("HOST=127.0.0.1");
    expect(env).toContain("DATABASE_PATH=/var/lib/dx-dy/dx-dy.db");
    expect(lstatSync(path.join(root, "etc/dx-dy/dx-dy.env")).mode & 0o777).toBe(
      0o600,
    );
    expect(unit).toContain("User=dx-dy");
    expect(unit).toContain("/opt/dx-dy/current/runtime/bin/node");
    expect(caddy).toContain("reverse_proxy 127.0.0.1:3000");
    expect(caddy).not.toContain("app:3000");
    expect(readlinkSync(path.join(root, "opt/dx-dy/current"))).toBe(
      "releases/0.3.10",
    );
    expect(
      existsSync(path.join(root, "opt/dx-dy/releases/0.3.10/runtime/bin/node")),
    ).toBe(true);
  });

  it("rejects unsupported hosts", () => {
    const root = temp();
    const osRelease = path.join(root, "os-release");
    writeFileSync(osRelease, 'ID=ubuntu\nVERSION_ID="20.04"\n');
    const result = spawnSync("bash", ["install.sh"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DXDY_TEST_MODE: "1",
        DXDY_ROOT_PREFIX: root,
        DXDY_OS_RELEASE_FILE: osRelease,
      },
      encoding: "utf8",
    });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Unsupported operating system");
  });

  it("contains no GHCR or alternate container-runtime dependency", () => {
    const installer = readFileSync("install.sh", "utf8");
    expect(installer).not.toMatch(/ghcr\.io|podman|nerdctl/);
    expect(installer).not.toContain("install docker");
    expect(installer).toContain("dnsutils libatomic1 caddy");
    expect(installer).not.toContain("dl.cloudsmith.io");
    expect(installer).toContain('cd "$INSTALL_ROOT/current/app"');
  });

  it("adds the Caddy import without accumulating whitespace", () => {
    const original = "unrelated.example.com { respond 200 }\n";
    const root = freshInstall("debian", "12", "amd64", true, original);
    const main = path.join(root, "etc/caddy/Caddyfile");
    expect(readFileSync(main, "utf8")).toBe(
      original + "import /etc/caddy/dx-dy.caddy\n",
    );
  });

  it("separates the Caddy import when the existing file lacks a newline", () => {
    const original = "unrelated.example.com { respond 200 }";
    const root = freshInstall("debian", "12", "amd64", true, original);
    expect(readFileSync(path.join(root, "etc/caddy/Caddyfile"), "utf8")).toBe(
      original + "\nimport /etc/caddy/dx-dy.caddy\n",
    );
  });

  it.each([
    ["isolated single file", false],
    ["process substitution", true],
  ])(
    "installs the verified release manager from %s",
    (_label, processSubstitution) => {
      const fixture = singleFileFixture();
      const result = runSingleFile(fixture, processSubstitution);
      expect(result.stderr).toBe("");
      expect(result.status).toBe(0);
      expect(readFileSync(fixture.installedManager, "utf8")).toBe(
        fixture.manager,
      );
      expect(lstatSync(fixture.installedManager).mode & 0o777).toBe(0o755);
    },
  );

  it("rejects a corrupted manager without replacing an existing manager", () => {
    const fixture = singleFileFixture("corrupt");
    const result = runSingleFile(fixture, true);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Manager checksum failed");
    expect(readFileSync(fixture.installedManager, "utf8")).toContain(
      "existing-manager",
    );
  });

  it("fails safely when the manager download fails", () => {
    const fixture = singleFileFixture("fail");
    const result = runSingleFile(fixture, true);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Failed to download release asset: dx-dy");
    expect(readFileSync(fixture.installedManager, "utf8")).toContain(
      "existing-manager",
    );
  });

  it("bootstraps a verified manager before migration and preserves the public manager", () => {
    const fixture = singleFileFixture();
    const before = prepareInstalledManager(fixture);
    mkdirSync(path.dirname(before.database), { recursive: true });
    writeFileSync(before.database, "schema004-business-data");
    const result = runManagerBootstrap(fixture);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(
      "Manager bootstrap complete: dx-dy 0.2.9 -> 0.3.10",
    );
    expect(readFileSync(fixture.installedManager, "utf8")).toBe(
      fixture.manager,
    );
    const retained = path.join(
      fixture.root,
      "opt/dx-dy/managers",
      `0.2.9-${createHash("sha256").update(before.old).digest("hex")}`,
      "dx-dy",
    );
    expect(readFileSync(retained)).toEqual(before.old);
    expect(readFileSync(before.database, "utf8")).toBe(
      "schema004-business-data",
    );
    const again = runManagerBootstrap(fixture);
    expect(again.status, again.stderr).toBe(0);
    expect(again.stdout).toContain("already complete");
  });

  it("leaves the old manager active when bootstrap checksum validation fails", () => {
    const fixture = singleFileFixture();
    const before = prepareInstalledManager(fixture);
    writeFileSync(path.join(fixture.assets, "dx-dy"), "corrupt manager\n");
    const result = runManagerBootstrap(fixture);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Manager checksum failed");
    expect(readFileSync(fixture.installedManager)).toEqual(before.old);
  });

  it("leaves the old manager active when bootstrap installation is interrupted", () => {
    const fixture = singleFileFixture();
    const before = prepareInstalledManager(fixture);
    const result = runManagerBootstrap(fixture, {
      DXDY_BOOTSTRAP_FAIL_BEFORE_RENAME: "1",
    });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Injected manager installation failure");
    expect(readFileSync(fixture.installedManager)).toEqual(before.old);
    expect(existsSync(`${fixture.installedManager}.new.${result.pid}`)).toBe(
      false,
    );
  });

  it("rejects a checksum-valid manager with invalid shell syntax", () => {
    const fixture = singleFileFixture();
    const before = prepareInstalledManager(fixture);
    const invalid = "#!/usr/bin/env bash\nif then\n";
    writeFileSync(path.join(fixture.assets, "dx-dy"), invalid);
    const manifest = JSON.parse(
      readFileSync(path.join(fixture.assets, "release-manifest.json"), "utf8"),
    );
    manifest.manager_sha256 = createHash("sha256")
      .update(invalid)
      .digest("hex");
    writeFileSync(
      path.join(fixture.assets, "release-manifest.json"),
      JSON.stringify(manifest),
    );
    const result = runManagerBootstrap(fixture);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Manager shell syntax validation failed");
    expect(readFileSync(fixture.installedManager)).toEqual(before.old);
  });

  it("serializes concurrent manager bootstrap attempts", async () => {
    const fixture = singleFileFixture();
    prepareInstalledManager(fixture);
    const env = {
      ...process.env,
      DXDY_TEST_MODE: "1",
      DXDY_ROOT_PREFIX: fixture.root,
      DXDY_ASSET_DIR: fixture.assets,
      DXDY_TEST_LOCK_HOLD_SECONDS: "1",
    };
    const first = spawn("bash", [fixture.script, "--bootstrap-manager"], {
      cwd: fixture.root,
      env,
      stdio: "ignore",
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    const second = runManagerBootstrap(fixture);
    expect(second.status).not.toBe(0);
    expect(second.stderr).toContain(
      "Another manager bootstrap is already running",
    );
    expect(await waitForExit(first)).toBe(0);
  });

  it("rejects an unusable bundled runtime before committing installation", () => {
    const fixture = singleFileFixture("asset", true);
    const result = runSingleFile(fixture, true);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Bundled Node runtime cannot start");
    expect(existsSync(fixture.installedManager)).toBe(false);
    expect(existsSync(path.join(fixture.root, "etc/dx-dy"))).toBe(false);
    expect(existsSync(path.join(fixture.root, "opt/dx-dy"))).toBe(false);
  });

  it("reinstalls after normal uninstall while preserving data and credentials", () => {
    const root = freshInstall("debian", "12", "amd64", true);
    const config = path.join(root, "etc/dx-dy");
    const data = path.join(root, "var/lib/dx-dy");
    const database = path.join(data, "dx-dy.db");
    const envFile = path.join(config, "dx-dy.env");
    const masterKey = readFileSync(envFile, "utf8").match(
      /^APP_MASTER_KEY=([a-f0-9]{64})$/m,
    )?.[1];
    expect(masterKey).toBeTruthy();
    writeFileSync(database, "retained database");
    rmSync(path.join(root, "opt/dx-dy"), { recursive: true, force: true });
    rmSync(path.join(root, "usr/local/bin/dx-dy"), { force: true });
    rmSync(path.join(root, "etc/systemd/system/dx-dy.service"), {
      force: true,
    });
    rmSync(path.join(root, "etc/caddy/dx-dy.caddy"), { force: true });

    const result = spawnSync("bash", ["install.sh"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DXDY_TEST_MODE: "1",
        DXDY_ROOT_PREFIX: root,
        DXDY_OS_RELEASE_FILE: path.join(root, "os-release"),
        DXDY_ARCH: "amd64",
      },
      encoding: "utf8",
    });
    expect(result.stderr).toBe("");
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
    expect(result.stdout).toContain("Retained native data detected");
    expect(result.stdout).toContain("Reusing retained domains");
    expect(readFileSync(database, "utf8")).toBe("retained database");
    expect(readFileSync(envFile, "utf8")).toContain(
      `APP_MASTER_KEY=${masterKey}`,
    );
    expect(readlinkSync(path.join(root, "opt/dx-dy/current"))).toBe(
      "releases/0.3.10",
    );
  });

  it("migrates a detected 0.1.8 Compose install after portable and full backups", () => {
    const root = temp();
    const config = path.join(root, "etc/dx-dy");
    const installRoot = path.join(root, "opt/dx-dy");
    const data = path.join(root, "var/lib/dx-dy");
    const backups = path.join(root, "var/backups/dx-dy");
    const bin = path.join(root, "bin");
    const calls = path.join(root, "docker-calls");
    const password = path.join(root, "migration-password");
    mkdirSync(config, { recursive: true });
    mkdirSync(installRoot, { recursive: true });
    mkdirSync(data, { recursive: true });
    mkdirSync(backups, { recursive: true });
    mkdirSync(bin, { recursive: true });
    writeFileSync(
      path.join(root, "os-release"),
      'ID=debian\nVERSION_ID="12"\n',
    );
    writeFileSync(
      path.join(installRoot, "docker-compose.yml"),
      "services: {}\n",
    );
    writeFileSync(
      path.join(config, "install.conf"),
      [
        "DXDY_VERSION=0.1.8",
        `DXDY_INSTALL_ROOT=${installRoot}`,
        `DXDY_DATA_DIR=${data}`,
        `DXDY_BACKUP_DIR=${backups}`,
        "DXDY_ADMIN_DOMAIN=panel.example.com",
        "DXDY_SUBSCRIPTION_DOMAIN=sub.example.com",
        "",
      ].join("\n"),
    );
    writeFileSync(
      path.join(config, "runtime.env"),
      `APP_MASTER_KEY=${"1".repeat(64)}\n`,
      { mode: 0o600 },
    );
    writeFileSync(password, "Synthetic-migration-password-123!\n", {
      mode: 0o600,
    });
    executable(
      path.join(bin, "docker"),
      `printf '%s\\n' "$*" >>"${calls}"\nif [[ "$*" == *"ps -q app"* ]]; then printf 'legacy-app\\n'; fi\nif [[ "$*" == *"database.mjs backup"* ]]; then target="\${*: -1}"; printf database >"${backups}/\${target##*/}"; fi\nif [[ "$*" == *"database.mjs bundle"* ]]; then target="\${*: -1}"; printf bundle >"${backups}/\${target##*/}"; fi`,
    );
    const result = spawnSync("bash", ["install.sh"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        DXDY_TEST_MODE: "1",
        DXDY_ROOT_PREFIX: root,
        DXDY_OS_RELEASE_FILE: path.join(root, "os-release"),
        DXDY_ARCH: "amd64",
        DXDY_MIGRATION_PASSWORD_FILE: password,
      },
      encoding: "utf8",
    });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(readFileSync(path.join(config, "install.conf"), "utf8")).toContain(
      "DXDY_RELEASE_MODEL=native-systemd",
    );
    expect(readFileSync(path.join(data, "dx-dy.db"), "utf8")).toBe("database");
    expect(
      readdirSync(backups).some((name) => name.endsWith(".psmbackup")),
    ).toBe(true);
    expect(readFileSync(calls, "utf8")).toContain("stop app caddy");
  });
});

function nativeFixture() {
  const root = temp();
  const config = path.join(root, "etc/dx-dy");
  const install = path.join(root, "opt/dx-dy");
  const data = path.join(root, "var/lib/dx-dy");
  const backups = path.join(root, "var/backups/dx-dy");
  const caddy = path.join(root, "etc/caddy");
  const bin = path.join(root, "bin");
  const calls = path.join(root, "calls");
  const current = path.join(install, "releases/0.1.9");
  mkdirSync(path.join(current, "runtime/bin"), { recursive: true });
  mkdirSync(path.join(current, "app/dist"), { recursive: true });
  mkdirSync(config, { recursive: true });
  mkdirSync(data, { recursive: true });
  mkdirSync(backups, { recursive: true });
  mkdirSync(caddy, { recursive: true });
  mkdirSync(bin, { recursive: true });
  writeFileSync(path.join(data, "dx-dy.db"), "database", { mode: 0o600 });
  symlinkSync("releases/0.1.9", path.join(install, "current"));
  writeFileSync(path.join(current, "RELEASE.json"), '{"version":"0.1.9"}\n');
  writeFileSync(
    path.join(current, "dx-dy.service"),
    "[Service]\nExecStart=/opt/dx-dy/current/runtime/bin/node /opt/dx-dy/current/app/dist/server.mjs\n",
  );
  writeFileSync(
    path.join(current, "Caddyfile.single"),
    "__ADMIN_DOMAIN__ { reverse_proxy 127.0.0.1:__INTERNAL_PORT__ }\n",
  );
  writeFileSync(
    path.join(current, "Caddyfile.dual"),
    `__ADMIN_DOMAIN__ {
\treverse_proxy 127.0.0.1:__INTERNAL_PORT__
}

__SUBSCRIPTION_DOMAIN__ {
\t@subscription path /s/* /health
\thandle @subscription {
\t\treverse_proxy 127.0.0.1:__INTERNAL_PORT__
\t}
\trespond 404
}
`,
  );
  executable(
    path.join(current, "runtime/bin/node"),
    `printf 'node cwd=%s args=%s\\n' "$PWD" "$*" >>"${calls}"\nif [[ "$*" == *"database.mjs backup"* ]]; then printf database >"\${*: -1}"; fi\nif [[ "$*" == *"database.mjs bundle"* ]]; then printf bundle >"\${*: -1}"; fi\nif [[ "$*" == *"database.mjs restore"* ]]; then cp "\${*: -1}" "$DATABASE_PATH"; fi`,
  );
  writeFileSync(
    path.join(config, "install.conf"),
    [
      "DXDY_VERSION=0.1.9",
      "DXDY_RELEASE_MODEL=native-systemd",
      "DXDY_REPOSITORY=torr9522/dx-dy",
      `DXDY_INSTALL_ROOT=${install}`,
      `DXDY_CONFIG_DIR=${config}`,
      `DXDY_DATA_DIR=${data}`,
      `DXDY_BACKUP_DIR=${backups}`,
      "DXDY_INTERNAL_PORT=3000",
      "DXDY_ADMIN_DOMAIN=panel.example.com",
      "DXDY_SUBSCRIPTION_DOMAIN=sub.example.com",
      `DXDY_CADDY_IMPORT=${path.join(caddy, "dx-dy.caddy")}`,
      `DXDY_CADDYFILE=${path.join(caddy, "Caddyfile")}`,
      "DXDY_CADDY_ADAPTER=caddyfile",
      `DXDY_CADDY_BINARY=${path.join(bin, "caddy")}`,
      "DXDY_SERVICE=dx-dy.service",
      `DXDY_SYSTEMD_UNIT_PATH=${path.join(root, "dx-dy.service")}`,
      "DXDY_ARCH=amd64",
      "DXDY_PREVIOUS_RELEASE=",
      "DXDY_LEGACY_ROOT=",
      "",
    ].join("\n"),
  );
  writeFileSync(
    path.join(config, "dx-dy.env"),
    `APP_MASTER_KEY=${"0".repeat(64)}\nDATABASE_PATH=${data}/dx-dy.db\n`,
    { mode: 0o600 },
  );
  writeFileSync(
    path.join(caddy, "dx-dy.caddy"),
    `panel.example.com {
	reverse_proxy 127.0.0.1:3000
}

sub.example.com {
	@subscription path /s/* /health
	handle @subscription {
		reverse_proxy 127.0.0.1:3000
	}
	respond 404
}
`,
  );
  writeFileSync(
    path.join(caddy, "Caddyfile"),
    `unrelated.example.com { respond 200 }\nimport ${path.join(caddy, "dx-dy.caddy")}\n`,
  );
  executable(
    path.join(bin, "systemctl"),
    `printf 'systemctl %s\\n' "$*" >>"${calls}"
if [[ "$*" == "stop dx-dy.service" ]]; then rm -f "${root}/service-active"; fi
if [[ "$*" == "start dx-dy.service" ]]; then touch "${root}/service-active"; fi
if [[ "$1" == is-active ]]; then
  if [[ "\${DXDY_MOCK_INACTIVE_SERVICE:-}" == "$2" ]]; then printf 'inactive\\n'; exit 3; fi
  printf 'active\\n'
fi
if [[ "\${DXDY_MOCK_START_FAIL:-0}" == 1 && "$*" == "start dx-dy.service" && ! -e "${root}/failed-once" ]]; then rm -f "${root}/service-active"; touch "${root}/failed-once"; exit 1; fi`,
  );
  executable(path.join(bin, "chown"), `printf 'chown %s\\n' "$*" >>"${calls}"`);
  executable(
    path.join(bin, "curl"),
    `if [[ "\${DXDY_MOCK_NEW_HEALTH_FAIL:-0}" == 1 && "$(readlink -f '${install}/current')" == '${install}/releases/0.3.10' ]]; then exit 22; fi
if [[ "\${DXDY_MOCK_CADDY_HEALTH_REQUIRES_ACTIVE:-0}" == 1 && "$*" == *"https://"* && ! -e '${root}/service-active' ]]; then exit 22; fi
if [[ "\${DXDY_MOCK_CADDY_HEALTH_FAIL_ONCE:-0}" == 1 && "$*" == *"https://sub.example.com/health"* && ! -e '${root}/caddy-health-failed-once' ]]; then touch '${root}/caddy-health-failed-once'; exit 22; fi
printf '{"name":"dx-dy","status":"ok","version":"0.1.9"}\\n'`,
  );
  executable(
    path.join(bin, "journalctl"),
    `printf 'journalctl %s\\n' "$*" >>"${calls}"`,
  );
  executable(
    path.join(bin, "caddy"),
    `command="\${1:-}"; shift || true
printf 'caddy %s %s\\n' "$command" "$*" >>"${calls}"
if [[ "\${DXDY_MOCK_CADDY_RELOAD_FAIL_ONCE:-0}" == 1 && "$command" == reload && ! -e "${root}/reload-failed-once" ]]; then touch "${root}/reload-failed-once"; exit 1; fi
config=""
while [[ $# -gt 0 ]]; do
  if [[ "$1" == --config ]]; then config="$2"; shift 2; else shift; fi
done
if [[ -n "\${DXDY_TEST_CADDY_CANDIDATE:-}" ]]; then config="$DXDY_TEST_CADDY_CANDIDATE"; fi
if [[ "$command" == adapt ]]; then
  candidate="\${DXDY_TEST_CADDY_CANDIDATE:-${path.join(caddy, "dx-dy.caddy")}}"
  if grep -q '^import ' "${path.join(caddy, "Caddyfile")}" && grep -q 'dxdy-import-probe.invalid' "$candidate"; then
    printf '{"host":"dxdy-import-probe.invalid"}\\n'
  else
    printf '{}\\n'
  fi
fi
if [[ -n "$config" ]] && grep -q 'INVALID_CADDY_FIXTURE' "$config"; then exit 1; fi`,
  );
  executable(
    path.join(bin, "ss"),
    "printf 'LISTEN 0 511 127.0.0.1:3000 0.0.0.0:*\\n'",
  );
  executable(path.join(bin, "getent"), "exit 0");
  writeFileSync(path.join(root, "release.json"), '{"tag_name":"v0.1.9"}\n');
  const managerPath = path.join(root, "dx-dy-manager");
  writeFileSync(managerPath, readFileSync("ops/dx-dy"));
  chmodSync(managerPath, 0o755);
  return {
    root,
    config,
    install,
    data,
    backups,
    caddy,
    bin,
    calls,
    managerPath,
  };
}
function manager(
  f: ReturnType<typeof nativeFixture>,
  args: string[],
  input = "",
  extraEnv: Record<string, string> = {},
) {
  return spawnSync("bash", ["ops/dx-dy", ...args], {
    cwd: process.cwd(),
    input,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${f.bin}:${process.env.PATH}`,
      DXDY_CONFIG_DIR: f.config,
      DXDY_ALLOW_TEST_PATHS: "1",
      DXDY_UPDATE_MOCK_DIR: f.root,
      DXDY_MANAGER_PATH: f.managerPath,
      ...extraEnv,
    },
  });
}

function prepareUpdate(f: ReturnType<typeof nativeFixture>) {
  const version = "0.3.10";
  const packageRoot = path.join(f.root, `dx-dy-${version}-linux-amd64`);
  mkdirSync(path.join(packageRoot, "runtime/bin"), { recursive: true });
  mkdirSync(path.join(packageRoot, "app/dist"), { recursive: true });
  executable(
    path.join(packageRoot, "runtime/bin/node"),
    `printf 'updated-node %s\\n' "$*" >>"${f.calls}"`,
  );
  writeFileSync(path.join(packageRoot, "app/dist/server.mjs"), "");
  writeFileSync(path.join(packageRoot, "app/dist/database.mjs"), "");
  writeFileSync(
    path.join(packageRoot, "dx-dy.service"),
    "[Service]\nExecStart=/opt/dx-dy/current/runtime/bin/node /opt/dx-dy/current/app/dist/server.mjs\n",
  );
  cpSync(
    "deploy/native/Caddyfile.single",
    path.join(packageRoot, "Caddyfile.single"),
  );
  cpSync(
    "deploy/native/Caddyfile.dual",
    path.join(packageRoot, "Caddyfile.dual"),
  );
  writeFileSync(
    path.join(packageRoot, "RELEASE.json"),
    JSON.stringify({
      version,
      release_model: "native-systemd",
      architecture: "amd64",
      git_commit: "a".repeat(40),
    }),
  );
  const artifact = `dx-dy-${version}-linux-amd64.tar.gz`;
  expect(
    spawnSync("tar", [
      "-czf",
      path.join(f.root, artifact),
      "-C",
      f.root,
      path.basename(packageRoot),
    ]).status,
  ).toBe(0);
  writeFileSync(
    path.join(f.root, "dx-dy"),
    "#!/usr/bin/env bash\necho updated-manager\n",
    { mode: 0o755 },
  );
  const hash = (file: string) =>
    createHash("sha256").update(readFileSync(file)).digest("hex");
  writeFileSync(
    path.join(f.root, "release.json"),
    JSON.stringify({ tag_name: `v${version}` }),
  );
  writeFileSync(
    path.join(f.root, "release-manifest.json"),
    JSON.stringify({
      version,
      repository: "torr9522/dx-dy",
      git_commit: "a".repeat(40),
      release_model: "native-systemd",
      architectures: ["amd64", "arm64"],
      artifacts: [
        {
          name: artifact,
          architecture: "amd64",
          sha256: hash(path.join(f.root, artifact)),
        },
      ],
      manager_sha256: hash(path.join(f.root, "dx-dy")),
    }),
  );
}

function repackUpdate(f: ReturnType<typeof nativeFixture>) {
  const version = "0.3.10";
  const artifact = `dx-dy-${version}-linux-amd64.tar.gz`;
  expect(
    spawnSync("tar", [
      "-czf",
      path.join(f.root, artifact),
      "-C",
      f.root,
      `dx-dy-${version}-linux-amd64`,
    ]).status,
  ).toBe(0);
  const manifestPath = path.join(f.root, "release-manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  manifest.artifacts[0].sha256 = createHash("sha256")
    .update(readFileSync(path.join(f.root, artifact)))
    .digest("hex");
  writeFileSync(manifestPath, JSON.stringify(manifest));
}

function discoveryFixture(argv?: string[]) {
  const f = nativeFixture();
  const proc = path.join(f.root, "proc");
  const pid = "4242";
  const processDir = path.join(proc, pid);
  const main = path.join(f.caddy, "Caddyfile");
  mkdirSync(processDir, { recursive: true });
  const configPath = path.join(f.config, "install.conf");
  writeFileSync(
    configPath,
    readFileSync(configPath, "utf8")
      .split("\n")
      .filter(
        (line) =>
          !line.startsWith("DXDY_CADDYFILE=") &&
          !line.startsWith("DXDY_CADDY_ADAPTER=") &&
          !line.startsWith("DXDY_CADDY_BINARY="),
      )
      .join("\n"),
  );
  const processArgv = argv ?? [
    path.join(f.bin, "caddy"),
    "run",
    "--config",
    main,
    "--adapter",
    "caddyfile",
  ];
  writeFileSync(
    path.join(processDir, "cmdline"),
    Buffer.from(`${processArgv.join("\0")}\0`),
  );
  symlinkSync(path.join(f.bin, "caddy"), path.join(processDir, "exe"));
  symlinkSync(f.caddy, path.join(processDir, "cwd"));
  return { ...f, proc, pid, main, processDir };
}

function discover(
  f: ReturnType<typeof discoveryFixture>,
  extraEnv: Record<string, string> = {},
) {
  return manager(f, ["caddy-discover"], "", {
    DXDY_PROC_ROOT: f.proc,
    DXDY_CADDY_MAINPID: f.pid,
    ...extraEnv,
  });
}

function setDiscoveryArgv(
  f: ReturnType<typeof discoveryFixture>,
  argv: string[],
) {
  writeFileSync(
    path.join(f.processDir, "cmdline"),
    Buffer.from(`${argv.join("\0")}\0`),
  );
}

describe("native manager", () => {
  it("CADDY-DISCOVERY-001 discovers the standard /etc-style main Caddyfile", () => {
    const f = discoveryFixture();
    const result = discover(f);
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(path.join(f.config, "install.conf"), "utf8")).toContain(
      `DXDY_CADDYFILE=${f.main}`,
    );
  });

  it("CADDY-DISCOVERY-002 accepts an explicit custom main configuration path", () => {
    const f = discoveryFixture();
    const custom = path.join(f.root, "custom caddy/main.conf");
    mkdirSync(path.dirname(custom), { recursive: true });
    writeFileSync(custom, `import ${path.join(f.caddy, "dx-dy.caddy")}\n`);
    setDiscoveryArgv(f, [
      path.join(f.bin, "caddy"),
      "run",
      "--config",
      custom,
      "--adapter",
      "caddyfile",
    ]);
    expect(discover(f).status).toBe(0);
    expect(discover(f).stdout).toContain(`Caddy main configuration: ${custom}`);
  });

  it("CADDY-DISCOVERY-003 supports a main config importing sites-enabled by glob", () => {
    const f = discoveryFixture();
    writeFileSync(f.main, `import ${path.join(f.caddy, "*.caddy")}\n`);
    expect(discover(f).status).toBe(0);
  });

  it("CADDY-DISCOVERY-004 keeps main config and managed fragment as distinct paths", () => {
    const f = discoveryFixture();
    const sites = path.join(f.caddy, "sites-enabled");
    const fragment = path.join(sites, "dx-dy.caddy");
    mkdirSync(sites);
    writeFileSync(fragment, readFileSync(path.join(f.caddy, "dx-dy.caddy")));
    const config = path.join(f.config, "install.conf");
    writeFileSync(
      config,
      readFileSync(config, "utf8").replace(
        `DXDY_CADDY_IMPORT=${path.join(f.caddy, "dx-dy.caddy")}`,
        `DXDY_CADDY_IMPORT=${fragment}`,
      ),
    );
    writeFileSync(f.main, `import ${path.join(sites, "*.caddy")}\n`);
    const result = discover(f);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(`Caddy main configuration: ${f.main}`);
    expect(result.stdout).toContain(`Caddy fragment: ${fragment}`);
  });

  it("CADDY-DISCOVERY-005 reuses a valid persisted DXDY_CADDYFILE", () => {
    const f = nativeFixture();
    const before = readFileSync(path.join(f.config, "install.conf"));
    const result = manager(f, ["caddy-discover"]);
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(path.join(f.config, "install.conf"))).toEqual(before);
  });

  it("CADDY-DISCOVERY-006 falls back from absent persisted data to the live process", () => {
    const f = discoveryFixture();
    expect(discover(f).status).toBe(0);
    expect(readFileSync(path.join(f.config, "install.conf"), "utf8")).toContain(
      "DXDY_CADDY_ADAPTER=caddyfile",
    );
  });

  it("CADDY-DISCOVERY-007 parses --config and --adapter as argv, including spaces", () => {
    const f = discoveryFixture();
    const main = path.join(f.root, "quoted path/Caddy Main");
    mkdirSync(path.dirname(main), { recursive: true });
    writeFileSync(main, "{}\n");
    setDiscoveryArgv(f, [
      path.join(f.bin, "caddy"),
      "run",
      `--config=${main}`,
      "--adapter=caddyfile",
    ]);
    expect(discover(f).status).toBe(0);
    expect(discover(f).stdout).toContain(`Caddy main configuration: ${main}`);
  });

  it("CADDY-DISCOVERY-008 honors the effective process argv from a systemd drop-in", () => {
    const f = discoveryFixture();
    const override = path.join(f.root, "drop-in/Caddyfile");
    mkdirSync(path.dirname(override), { recursive: true });
    writeFileSync(override, "{}\n");
    setDiscoveryArgv(f, [
      path.join(f.bin, "caddy"),
      "run",
      "--config",
      override,
      "--adapter",
      "caddyfile",
    ]);
    expect(discover(f).stdout).toContain(
      `Caddy main configuration: ${override}`,
    );
  });

  it("CADDY-DISCOVERY-009 records the executable and arguments of the live MainPID", () => {
    const f = discoveryFixture();
    expect(discover(f).status).toBe(0);
    expect(readFileSync(path.join(f.config, "install.conf"), "utf8")).toContain(
      `DXDY_CADDY_BINARY=${path.join(f.bin, "caddy")}`,
    );
  });

  it("CADDY-DISCOVERY-010 supports a symlinked main configuration", () => {
    const f = discoveryFixture();
    const link = path.join(f.caddy, "active-config");
    symlinkSync(f.main, link);
    setDiscoveryArgv(f, [
      path.join(f.bin, "caddy"),
      "run",
      "--config",
      link,
      "--adapter",
      "caddyfile",
    ]);
    expect(discover(f).status).toBe(0);
  });

  it("CADDY-DISCOVERY-011 fails closed when argv contains multiple config candidates", () => {
    const f = discoveryFixture();
    setDiscoveryArgv(f, [
      path.join(f.bin, "caddy"),
      "run",
      "--config",
      f.main,
      "--config",
      f.main,
      "--adapter",
      "caddyfile",
    ]);
    expect(discover(f).status).not.toBe(0);
  });

  it("fails closed for --resume because the file-backed main config is not authoritative", () => {
    const f = discoveryFixture();
    setDiscoveryArgv(f, [
      path.join(f.bin, "caddy"),
      "run",
      "--resume",
      "--config",
      f.main,
    ]);
    expect(discover(f).status).not.toBe(0);
  });

  it("fails closed for a non-Caddyfile adapter", () => {
    const f = discoveryFixture();
    setDiscoveryArgv(f, [
      path.join(f.bin, "caddy"),
      "run",
      "--config",
      f.main,
      "--adapter",
      "json",
    ]);
    expect(discover(f).status).not.toBe(0);
  });

  it("CADDY-DISCOVERY-012 fails closed when Caddy has no MainPID", () => {
    const f = discoveryFixture();
    const result = manager(f, ["caddy-discover"], "", {
      DXDY_PROC_ROOT: f.proc,
    });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Cannot uniquely determine");
  });

  it("CADDY-DISCOVERY-013 fails closed when the main config is missing", () => {
    const f = discoveryFixture();
    rmSync(f.main);
    expect(discover(f).status).not.toBe(0);
  });

  it("CADDY-DISCOVERY-014 rejects a main config path that is not a readable file", () => {
    const f = discoveryFixture();
    rmSync(f.main);
    mkdirSync(f.main);
    expect(discover(f).status).not.toBe(0);
  });

  it("CADDY-DISCOVERY-015 makes no runtime, database, or Caddy change on discovery failure", () => {
    const f = discoveryFixture();
    const database = readFileSync(path.join(f.data, "dx-dy.db"));
    const fragment = readFileSync(path.join(f.caddy, "dx-dy.caddy"));
    const current = readlinkSync(path.join(f.install, "current"));
    rmSync(f.main);
    prepareUpdate(f);
    expect(
      manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" }).status,
    ).not.toBe(0);
    expect(readFileSync(path.join(f.data, "dx-dy.db"))).toEqual(database);
    expect(readFileSync(path.join(f.caddy, "dx-dy.caddy"))).toEqual(fragment);
    expect(readlinkSync(path.join(f.install, "current"))).toBe(current);
  });

  it("CADDY-DISCOVERY-016 validates the complete main config with the candidate fragment", () => {
    const f = nativeFixture();
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(f.calls, "utf8")).toContain("caddy validate");

    const missingImport = nativeFixture();
    writeFileSync(
      path.join(missingImport.caddy, "Caddyfile"),
      "unrelated.example.com { respond 200 }\n",
    );
    prepareUpdate(missingImport);
    expect(
      manager(missingImport, ["update"], "", { DXDY_UPDATE_YES: "1" }).status,
    ).not.toBe(0);
  });

  it("rejects local update assets unless an explicit test mode is active", () => {
    const f = nativeFixture();
    prepareUpdate(f);
    const testEnv = {
      PATH: `${f.bin}:${process.env.PATH || "/usr/bin:/bin"}`,
      DXDY_CONFIG_DIR: f.config,
      DXDY_UPDATE_MOCK_DIR: f.root,
      DXDY_MANAGER_PATH: f.managerPath,
      DXDY_UPDATE_YES: "1",
    };
    const needsSudo = (process.getuid?.() ?? 0) !== 0;
    const result = spawnSync(
      needsSudo ? "sudo" : "bash",
      needsSudo
        ? [
            "-n",
            "env",
            ...Object.entries(testEnv).map(([key, value]) => `${key}=${value}`),
            "bash",
            "ops/dx-dy",
            "update",
          ]
        : ["ops/dx-dy", "update"],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        env: needsSudo
          ? { PATH: process.env.PATH || "/usr/bin:/bin" }
          : { ...process.env, ...testEnv },
      },
    );
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Local update assets are disabled");
  });

  it("uses systemd for lifecycle and journalctl for logs", () => {
    const f = nativeFixture();
    expect(manager(f, ["status"]).stdout).toContain(
      "Release model: native-systemd",
    );
    expect(manager(f, ["start"]).status).toBe(0);
    expect(manager(f, ["stop"]).status).toBe(0);
    expect(manager(f, ["restart"]).status).toBe(0);
    expect(manager(f, ["logs", "app", "25"]).status).toBe(0);
    const calls = readFileSync(f.calls, "utf8");
    expect(calls).toContain("systemctl start dx-dy.service");
    expect(calls).toContain("systemctl stop dx-dy.service");
    expect(calls).toContain("systemctl restart dx-dy.service");
    expect(calls).toContain("journalctl -u dx-dy.service -n 25");
    expect(calls).not.toContain("docker");
  });

  it("renders an inactive service state exactly once", () => {
    const f = nativeFixture();
    const result = manager(f, ["status"], "", {
      DXDY_MOCK_INACTIVE_SERVICE: "dx-dy.service",
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Application service: inactive\n");
    expect(result.stdout.match(/inactive/g)).toHaveLength(1);
  });

  it("runs WAL-safe backup through the bundled application CLI", () => {
    const f = nativeFixture();
    const result = manager(f, ["backup", "db"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("SHA-256:");
    expect(readdirSync(f.backups).some((name) => name.endsWith(".db"))).toBe(
      true,
    );
    expect(readFileSync(f.calls, "utf8")).toContain("database.mjs backup");
    expect(readFileSync(f.calls, "utf8")).toContain(
      `cwd=${path.join(f.install, "current/app")}`,
    );
  });

  it("restores a full migration bundle through the application CLI", () => {
    const f = nativeFixture();
    const bundle = path.join(f.backups, "fixture.psmbackup");
    writeFileSync(bundle, "synthetic bundle");
    const result = manager(
      f,
      ["restore", bundle],
      "Synthetic-restore-password!\nSynthetic-restore-password!\n",
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Restore completed");
    const calls = readFileSync(f.calls, "utf8");
    expect(calls).toContain("database.mjs restore");
    expect(calls).toContain(`chown -R -h dx-dy:dx-dy -- ${f.data}`);
  });

  it("recognizes that 0.1.9 is already current", () => {
    const f = nativeFixture();
    const result = manager(f, ["update"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Already current.");
  });

  it("serializes concurrent update attempts", async () => {
    const f = nativeFixture();
    const env = {
      ...process.env,
      PATH: `${f.bin}:${process.env.PATH}`,
      DXDY_CONFIG_DIR: f.config,
      DXDY_ALLOW_TEST_PATHS: "1",
      DXDY_UPDATE_MOCK_DIR: f.root,
      DXDY_MANAGER_PATH: f.managerPath,
      DXDY_TEST_LOCK_HOLD_SECONDS: "1",
    };
    const first = spawn("bash", ["ops/dx-dy", "update"], {
      cwd: process.cwd(),
      env,
      stdio: "ignore",
    });
    await new Promise((resolve) => setTimeout(resolve, 150));
    const second = manager(f, ["update"]);
    expect(second.status).not.toBe(0);
    expect(second.stderr).toContain("Another update is already running");
    expect(await waitForExit(first)).toBe(0);
  });

  it("installs an update through a new release directory and atomic symlink", () => {
    const f = nativeFixture();
    for (const version of ["0.1.6", "0.1.7", "0.1.8"])
      mkdirSync(path.join(f.install, "releases", version));
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Updated to dx-dy 0.3.10");
    expect(readlinkSync(path.join(f.install, "current"))).toBe(
      "releases/0.3.10",
    );
    expect(readFileSync(path.join(f.config, "install.conf"), "utf8")).toContain(
      "DXDY_VERSION=0.3.10",
    );
    expect(existsSync(path.join(f.install, "releases/0.1.9"))).toBe(true);
  });

  it("CADDY-DUAL-001 fresh dual config includes the Smart route", () => {
    expect(readFileSync("deploy/native/Caddyfile.dual", "utf8")).toContain(
      "/smart/*",
    );
  });

  it("CADDY-DUAL-002 fresh dual config includes the explicit client route", () => {
    expect(readFileSync("deploy/native/Caddyfile.dual", "utf8")).toContain(
      "/client/*",
    );
  });

  it("keeps SPA routes on the admin host and outside the dual subscription allowlist", () => {
    const single = readFileSync("deploy/native/Caddyfile.single", "utf8");
    const dual = readFileSync("deploy/native/Caddyfile.dual", "utf8");
    expect(single).toContain("reverse_proxy 127.0.0.1:__INTERNAL_PORT__");
    expect(dual).toContain(
      "@subscription path /s/* /smart/* /client/* /health",
    );
    expect(dual).toContain("respond 404");
    for (const adminRoute of ["/nodes/*", "/subscriptions/*", "/settings"])
      expect(dual).not.toContain(adminRoute);
  });

  it("CADDY-DUAL-003 reconciles a v0.3.0 stale dual-domain fragment", () => {
    const f = nativeFixture();
    const config = path.join(f.config, "install.conf");
    writeFileSync(
      config,
      readFileSync(config, "utf8").replace(
        "DXDY_VERSION=0.1.9",
        "DXDY_VERSION=0.3.0",
      ),
    );
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status, result.stderr).toBe(0);
    const rendered = readFileSync(path.join(f.caddy, "dx-dy.caddy"), "utf8");
    expect(rendered).toContain("/s/* /smart/* /client/* /health");
    expect(result.stdout).toContain("Caddy configuration reconciled");
  });

  it("CADDY-DUAL-004 reconciles a v0.3.1 stale dual-domain fragment", () => {
    const f = nativeFixture();
    const config = path.join(f.config, "install.conf");
    writeFileSync(
      config,
      readFileSync(config, "utf8").replace(
        "DXDY_VERSION=0.1.9",
        "DXDY_VERSION=0.3.1",
      ),
    );
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(path.join(f.caddy, "dx-dy.caddy"), "utf8")).toContain(
      "/s/* /smart/* /client/* /health",
    );
  });

  it("CADDY-DUAL-005 keeps a single-domain installation single-domain", () => {
    const f = nativeFixture();
    const config = path.join(f.config, "install.conf");
    writeFileSync(
      config,
      readFileSync(config, "utf8").replace(
        "DXDY_SUBSCRIPTION_DOMAIN=sub.example.com",
        "DXDY_SUBSCRIPTION_DOMAIN=panel.example.com",
      ),
    );
    writeFileSync(
      path.join(f.caddy, "dx-dy.caddy"),
      readFileSync(path.join(f.install, "current/Caddyfile.single"), "utf8")
        .replaceAll("__ADMIN_DOMAIN__", "panel.example.com")
        .replaceAll("__INTERNAL_PORT__", "3000"),
    );
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status, result.stderr).toBe(0);
    const rendered = readFileSync(path.join(f.caddy, "dx-dy.caddy"), "utf8");
    expect(rendered.match(/^panel\.example\.com \{/gm)).toHaveLength(1);
    expect(rendered).not.toContain("sub.example.com");
  });

  it("CADDY-DUAL-006 preserves configured admin and subscription domains", () => {
    const f = nativeFixture();
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status, result.stderr).toBe(0);
    const rendered = readFileSync(path.join(f.caddy, "dx-dy.caddy"), "utf8");
    expect(rendered).toContain("panel.example.com {");
    expect(rendered).toContain("sub.example.com {");
    const config = readFileSync(path.join(f.config, "install.conf"), "utf8");
    expect(config).toContain("DXDY_ADMIN_DOMAIN=panel.example.com");
    expect(config).toContain("DXDY_SUBSCRIPTION_DOMAIN=sub.example.com");
  });

  it("CADDY-DISCOVERY-020 preserves unrelated site configuration", () => {
    const f = nativeFixture();
    const main = path.join(f.caddy, "Caddyfile");
    const before = readFileSync(main);
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(main)).toEqual(before);
  });

  it("preserves a customized fragment instead of replacing its TLS policy", () => {
    const f = nativeFixture();
    const fragment = path.join(f.caddy, "dx-dy.caddy");
    const customized = readFileSync(fragment, "utf8").replace(
      "panel.example.com {",
      "https://panel.example.com {\n\ttls {\n\t\tissuer acme\n\t}",
    );
    writeFileSync(fragment, customized);
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Preserved customized Caddy fragment");
    expect(readFileSync(fragment, "utf8")).toBe(customized);
    expect(readFileSync(f.calls, "utf8")).not.toContain("caddy reload");
  });

  it("CADDY-DUAL-008 leaves the old fragment active when candidate validation fails", () => {
    const f = nativeFixture();
    const fragment = path.join(f.caddy, "dx-dy.caddy");
    const before = readFileSync(fragment);
    prepareUpdate(f);
    writeFileSync(
      path.join(f.root, "dx-dy-0.3.10-linux-amd64/Caddyfile.dual"),
      "INVALID_CADDY_FIXTURE\n",
    );
    repackUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status).not.toBe(0);
    expect(readFileSync(fragment)).toEqual(before);
    expect(result.stdout).toContain("ROLLBACK: PASS");
  });

  it("CADDY-DISCOVERY-017 restores the old fragment when Caddy reload fails", () => {
    const f = nativeFixture();
    const fragment = path.join(f.caddy, "dx-dy.caddy");
    const before = readFileSync(fragment);
    prepareUpdate(f);
    const result = manager(f, ["update"], "", {
      DXDY_UPDATE_YES: "1",
      DXDY_MOCK_CADDY_RELOAD_FAIL_ONCE: "1",
    });
    expect(result.status).not.toBe(0);
    expect(readFileSync(fragment)).toEqual(before);
    expect(result.stdout).toContain("ROLLBACK: PASS");
  });

  it("CADDY-DISCOVERY-018 restores the old fragment when public health fails", () => {
    const f = nativeFixture();
    const fragment = path.join(f.caddy, "dx-dy.caddy");
    const before = readFileSync(fragment);
    prepareUpdate(f);
    const result = manager(f, ["update"], "", {
      DXDY_UPDATE_YES: "1",
      DXDY_MOCK_CADDY_HEALTH_FAIL_ONCE: "1",
    });
    expect(result.status).not.toBe(0);
    expect(readFileSync(fragment)).toEqual(before);
    expect(result.stdout).toContain("ROLLBACK: PASS");
  });

  it("CADDY-DUAL-011 makes a repeated update a no-op", () => {
    const f = nativeFixture();
    prepareUpdate(f);
    expect(manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" }).status).toBe(0);
    const fragment = path.join(f.caddy, "dx-dy.caddy");
    const before = createHash("sha256")
      .update(readFileSync(fragment))
      .digest("hex");
    const again = manager(f, ["update"]);
    expect(again.status).toBe(0);
    expect(again.stdout).toContain("Already current");
    expect(
      createHash("sha256").update(readFileSync(fragment)).digest("hex"),
    ).toBe(before);
  });

  it("CADDY-DISCOVERY-019 keeps repeated reconciliation byte-identical without reload", () => {
    const f = nativeFixture();
    const fragment = path.join(f.caddy, "dx-dy.caddy");
    const canonical = readFileSync("deploy/native/Caddyfile.dual", "utf8")
      .replaceAll("__ADMIN_DOMAIN__", "panel.example.com")
      .replaceAll("__SUBSCRIPTION_DOMAIN__", "sub.example.com")
      .replaceAll("__INTERNAL_PORT__", "3000");
    writeFileSync(fragment, canonical);
    const before = readFileSync(fragment);
    prepareUpdate(f);
    const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("already current and healthy");
    expect(readFileSync(fragment)).toEqual(before);
  });

  it("leaves no partial fragment when replacement is interrupted before rename", () => {
    const f = nativeFixture();
    const fragment = path.join(f.caddy, "dx-dy.caddy");
    const before = readFileSync(fragment);
    prepareUpdate(f);
    const result = manager(f, ["update"], "", {
      DXDY_UPDATE_YES: "1",
      DXDY_TEST_INTERRUPT_BEFORE_CADDY_RENAME: "1",
    });
    expect(result.status).not.toBe(0);
    expect(readFileSync(fragment)).toEqual(before);
    expect(readdirSync(f.caddy).some((name) => name.includes(".next."))).toBe(
      false,
    );
  });

  it("restores the old release link and database after failed update start", () => {
    const f = nativeFixture();
    prepareUpdate(f);
    const result = manager(f, ["update"], "", {
      DXDY_UPDATE_YES: "1",
      DXDY_MOCK_START_FAIL: "1",
    });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain("ROLLBACK: PASS");
    expect(readlinkSync(path.join(f.install, "current"))).toBe(
      path.join(f.install, "releases/0.1.9"),
    );
    expect(readFileSync(path.join(f.config, "install.conf"), "utf8")).toContain(
      "DXDY_VERSION=0.1.9",
    );
    expect(readFileSync(f.calls, "utf8")).toContain("database.mjs restore");
  });

  it("starts the restored application before checking public rollback health", () => {
    const f = nativeFixture();
    prepareUpdate(f);
    const result = manager(f, ["update"], "", {
      DXDY_UPDATE_YES: "1",
      DXDY_MOCK_START_FAIL: "1",
      DXDY_MOCK_CADDY_HEALTH_REQUIRES_ACTIVE: "1",
    });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain("ROLLBACK: PASS");
    const calls = readFileSync(f.calls, "utf8");
    expect(calls.lastIndexOf("systemctl start dx-dy.service")).toBeGreaterThan(
      calls.lastIndexOf("caddy reload"),
    );
  });

  it("discards a persisted update interrupted before release activation", () => {
    const f = nativeFixture();
    const oldRelease = path.join(f.install, "releases/0.1.9");
    const newRelease = path.join(f.install, "releases/0.3.10");
    mkdirSync(newRelease, { recursive: true });
    const backup = path.join(f.backups, "interrupted.db");
    writeFileSync(backup, "database");
    const state = path.join(f.config, "update-state.json");
    writeFileSync(
      state,
      JSON.stringify({
        format: 1,
        phase: "prepared",
        old_release: oldRelease,
        new_release: newRelease,
        backup,
        backup_fingerprint: createHash("sha256")
          .update(readFileSync(backup))
          .digest("hex"),
        old_version: "0.1.9",
        new_version: "0.3.10",
        old_previous: "",
      }),
    );
    const result = manager(f, ["update"]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("before release activation");
    expect(existsSync(state)).toBe(false);
    expect(readlinkSync(path.join(f.install, "current"))).toBe(
      "releases/0.1.9",
    );
  });

  it("finalizes a persisted update when the activated release is healthy", () => {
    const f = nativeFixture();
    prepareUpdate(f);
    const oldRelease = path.join(f.install, "releases/0.1.9");
    const newRelease = path.join(f.install, "releases/0.3.10");
    cpSync(path.join(f.root, "dx-dy-0.3.10-linux-amd64"), newRelease, {
      recursive: true,
    });
    rmSync(path.join(f.install, "current"));
    symlinkSync("releases/0.3.10", path.join(f.install, "current"));
    const config = path.join(f.config, "install.conf");
    writeFileSync(
      config,
      readFileSync(config, "utf8").replace(
        "DXDY_VERSION=0.1.9",
        "DXDY_VERSION=0.3.10",
      ),
    );
    const backup = path.join(f.backups, "interrupted.db");
    writeFileSync(backup, "database");
    const state = path.join(f.config, "update-state.json");
    writeFileSync(
      state,
      JSON.stringify({
        format: 1,
        phase: "switched",
        old_release: oldRelease,
        new_release: newRelease,
        backup,
        backup_fingerprint: createHash("sha256")
          .update(readFileSync(backup))
          .digest("hex"),
        old_version: "0.1.9",
        new_version: "0.3.10",
        old_previous: "",
      }),
    );
    const result = manager(f, ["update"]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("Finalized an interrupted update");
    expect(existsSync(state)).toBe(false);
    expect(readlinkSync(path.join(f.install, "current"))).toBe(
      "releases/0.3.10",
    );
    expect(readFileSync(path.join(f.caddy, "dx-dy.caddy"), "utf8")).toContain(
      "/s/* /smart/* /client/* /health",
    );
  });

  it("rolls back a persisted unhealthy switched update before retrying", () => {
    const f = nativeFixture();
    prepareUpdate(f);
    const oldRelease = path.join(f.install, "releases/0.1.9");
    const newRelease = path.join(f.install, "releases/0.3.10");
    cpSync(path.join(f.root, "dx-dy-0.3.10-linux-amd64"), newRelease, {
      recursive: true,
    });
    rmSync(path.join(f.install, "current"));
    symlinkSync("releases/0.3.10", path.join(f.install, "current"));
    const config = path.join(f.config, "install.conf");
    writeFileSync(
      config,
      readFileSync(config, "utf8").replace(
        "DXDY_VERSION=0.1.9",
        "DXDY_VERSION=0.3.10",
      ),
    );
    const backup = path.join(f.backups, "interrupted.db");
    writeFileSync(backup, "database");
    const state = path.join(f.config, "update-state.json");
    writeFileSync(
      state,
      JSON.stringify({
        format: 1,
        phase: "switched",
        old_release: oldRelease,
        new_release: newRelease,
        backup,
        backup_fingerprint: createHash("sha256")
          .update(readFileSync(backup))
          .digest("hex"),
        old_version: "0.1.9",
        new_version: "0.3.10",
        old_previous: "",
      }),
    );
    const result = manager(f, ["update"], "", {
      DXDY_MOCK_NEW_HEALTH_FAIL: "1",
    });
    expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
    expect(result.stderr).toContain("ROLLBACK: PASS");
    expect(existsSync(state)).toBe(false);
    expect(readlinkSync(path.join(f.install, "current"))).toBe(oldRelease);
    expect(readFileSync(config, "utf8")).toContain("DXDY_VERSION=0.1.9");
    expect(readFileSync(path.join(f.data, "dx-dy.db"), "utf8")).toBe(
      "database",
    );
  });

  for (const backupFailure of ["none", "invalid", "different"] as const)
    it(`handles an update that has really migrated schema 003 to 004 before failing (${backupFailure === "none" ? "validated rollback preserves schema and tokens" : backupFailure === "invalid" ? "invalid backup stays stopped" : "business-different backup stays stopped"})`, async () => {
      const f = nativeFixture();
      prepareUpdate(f);
      const old = path.join(f.install, "releases/0.1.9");
      const oldMigrations = path.join(old, "app/migrations");
      mkdirSync(oldMigrations);
      for (const file of [
        "001_initial.sql",
        "002_node_collections.sql",
        "003_subscription_local_nodes.sql",
      ])
        cpSync(path.join("migrations", file), path.join(oldMigrations, file));
      const database = path.join(f.data, "dx-dy.db");
      rmSync(database);
      const store = new Store(database);
      await store.migrate(oldMigrations);
      const token = "S".repeat(43);
      store.run(
        "INSERT INTO subscriptions(name,remark,token_hash,token_ciphertext,enabled,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
        "Preserved subscription",
        "Preserved remark",
        digest(token),
        encryptToken(token, Buffer.from("0".repeat(64), "hex")),
        1,
        "synthetic timestamp",
        "synthetic timestamp",
      );
      const expected = store.all("SELECT * FROM subscriptions");
      store.close();
      const future = path.join(f.root, "migrated.db");
      cpSync(database, future);
      const migrated = new Store(future);
      await migrated.migrate();
      migrated.close();
      const different = path.join(f.root, "different-valid.db");
      cpSync(database, different);
      const other = new DatabaseSync(different);
      other
        .prepare("UPDATE subscriptions SET remark=?")
        .run("structurally valid but wrong business state");
      other.close();
      const cli = path.join(old, "app/dist/database.mjs");
      const build = spawnSync(
        "pnpm",
        [
          "exec",
          "esbuild",
          "scripts/database.ts",
          "--bundle",
          "--platform=node",
          "--format=esm",
          "--packages=external",
          `--outfile=${cli}`,
        ],
        { encoding: "utf8" },
      );
      expect(build.status, build.stderr).toBe(0);
      symlinkSync(
        path.resolve("node_modules"),
        path.join(old, "app/node_modules"),
      );
      executable(
        path.join(old, "runtime/bin/node"),
        `exec '${process.execPath}' "$@"`,
      );
      executable(
        path.join(f.bin, "systemctl"),
        `printf 'systemctl %s\\n' "$*" >>'${f.calls}'\nif [[ "$*" == 'start dx-dy.service' && ! -f '${f.root}/failed-once' ]]; then\n cp '${future}' '${database}'\n touch '${f.root}/failed-once'\n ${backupFailure === "invalid" ? `for file in '${f.backups}'/*.db; do printf invalid >"$file"; done` : backupFailure === "different" ? `for file in '${f.backups}'/*.db; do cp '${different}' "$file"; done` : ":"}\n exit 1\nfi`,
      );
      const result = manager(f, ["update"], "", { DXDY_UPDATE_YES: "1" });
      expect(result.status).not.toBe(0);
      const actual = new DatabaseSync(database, { readOnly: true });
      try {
        expect(
          actual.prepare("PRAGMA integrity_check").get()?.integrity_check,
        ).toBe("ok");
        expect(actual.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
        expect(actual.prepare("SELECT * FROM subscriptions").all()).toEqual(
          expected,
        );
        const count = actual
          .prepare("SELECT COUNT(*) AS n FROM schema_migrations")
          .get()?.n;
        expect(count, result.stdout + result.stderr).toBe(
          backupFailure === "none" ? 3 : 4,
        );
      } finally {
        actual.close();
      }
      expect(result.stdout + result.stderr).toContain(
        backupFailure === "none" ? "ROLLBACK: PASS" : "ROLLBACK: FAIL",
      );
      const starts = readFileSync(f.calls, "utf8")
        .split("\n")
        .filter((line) => line === "systemctl start dx-dy.service");
      expect(starts).toHaveLength(backupFailure === "none" ? 2 : 1);
      if (backupFailure === "none") {
        const retained = readdirSync(f.data).find((name) =>
          name.startsWith(".update-rollback-"),
        );
        expect(retained).toBeTruthy();
        const failed = new DatabaseSync(
          path.join(f.data, retained!, "failed-dx-dy.db"),
          { readOnly: true },
        );
        expect(
          failed.prepare("SELECT COUNT(*) AS n FROM schema_migrations").get()
            ?.n,
        ).toBe(4);
        failed.close();
      }
    });

  it("removes only the dx-dy Caddy import during normal uninstall", () => {
    const f = nativeFixture();
    const result = manager(f, ["uninstall"], "1\n");
    expect(result.status).toBe(0);
    expect(existsSync(f.install)).toBe(false);
    expect(existsSync(f.config)).toBe(true);
    expect(existsSync(f.data)).toBe(true);
    expect(existsSync(f.backups)).toBe(true);
    expect(readFileSync(path.join(f.caddy, "Caddyfile"), "utf8")).toBe(
      "unrelated.example.com { respond 200 }\n",
    );
    expect(existsSync(path.join(f.caddy, "dx-dy.caddy"))).toBe(false);
  });

  it("removes the dx-dy Caddy import during full purge", () => {
    const f = nativeFixture();
    const result = manager(f, ["uninstall"], "2\nDELETE\n");
    expect(result.status).toBe(0);
    expect(existsSync(f.install)).toBe(false);
    expect(existsSync(f.config)).toBe(false);
    expect(existsSync(f.data)).toBe(false);
    expect(existsSync(f.backups)).toBe(false);
    expect(readFileSync(path.join(f.caddy, "Caddyfile"), "utf8")).toBe(
      "unrelated.example.com { respond 200 }\n",
    );
    expect(existsSync(path.join(f.caddy, "dx-dy.caddy"))).toBe(false);
  });
});
