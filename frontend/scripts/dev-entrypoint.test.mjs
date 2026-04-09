import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  getMissingPackages,
  getRequiredPackages,
  hashLockfile,
  shouldInstallDependencies,
} from "./dev-entrypoint.mjs";

describe("getRequiredPackages", () => {
  it("collects runtime and dev dependencies", () => {
    expect(
      getRequiredPackages({
        dependencies: { exifr: "^7.1.3" },
        devDependencies: { vitest: "^4.1.3" },
      }),
    ).toEqual(["exifr", "vitest"]);
  });
});

describe("getMissingPackages", () => {
  it("flags missing packages, including scoped packages", () => {
    const existingPaths = new Set([
      path.join("/app/node_modules", "exifr", "package.json"),
    ]);

    const missing = getMissingPackages(
      "/app/node_modules",
      ["exifr", "@playwright/test"],
      (candidate) => existingPaths.has(candidate),
    );

    expect(missing).toEqual(["@playwright/test"]);
  });
});

describe("shouldInstallDependencies", () => {
  it("requests npm ci when a package is missing", () => {
    expect(
      shouldInstallDependencies({
        currentLockfileHash: "abc",
        storedLockfileHash: "abc",
        missingPackages: ["exifr"],
      }),
    ).toEqual({
      needed: true,
      reason: "missing packages: exifr",
    });
  });

  it("requests npm ci when the dependency state file is missing", () => {
    expect(
      shouldInstallDependencies({
        currentLockfileHash: "abc",
        storedLockfileHash: null,
        missingPackages: [],
      }),
    ).toEqual({
      needed: true,
      reason: "dependency state file missing",
    });
  });

  it("requests npm ci when package-lock.json changed", () => {
    expect(
      shouldInstallDependencies({
        currentLockfileHash: "new",
        storedLockfileHash: "old",
        missingPackages: [],
      }),
    ).toEqual({
      needed: true,
      reason: "package-lock.json changed",
    });
  });

  it("skips npm ci when node_modules matches package-lock.json", () => {
    const lockfileHash = hashLockfile('{"name":"frontend"}');

    expect(
      shouldInstallDependencies({
        currentLockfileHash: lockfileHash,
        storedLockfileHash: lockfileHash,
        missingPackages: [],
      }),
    ).toEqual({
      needed: false,
      reason: null,
    });
  });
});
