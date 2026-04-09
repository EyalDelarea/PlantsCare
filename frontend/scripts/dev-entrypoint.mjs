import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(__dirname, "..");
const packageJsonPath = path.join(projectDir, "package.json");
const lockfilePath = path.join(projectDir, "package-lock.json");
const nodeModulesDir = path.join(projectDir, "node_modules");
const lockfileHashPath = path.join(nodeModulesDir, ".package-lock.hash");

export function getRequiredPackages(packageJson) {
  return [
    ...Object.keys(packageJson.dependencies ?? {}),
    ...Object.keys(packageJson.devDependencies ?? {}),
  ].sort();
}

export function getMissingPackages(nodeModulesPath, packageNames, existsSync = fs.existsSync) {
  return packageNames.filter((packageName) => {
    const packageJsonFile = path.join(
      nodeModulesPath,
      ...packageName.split("/"),
      "package.json",
    );
    return !existsSync(packageJsonFile);
  });
}

export function hashLockfile(lockfileContents) {
  return createHash("sha256").update(lockfileContents).digest("hex");
}

export function shouldInstallDependencies({
  currentLockfileHash,
  storedLockfileHash,
  missingPackages,
}) {
  if (missingPackages.length > 0) {
    return {
      needed: true,
      reason: `missing packages: ${missingPackages.join(", ")}`,
    };
  }

  if (storedLockfileHash !== currentLockfileHash) {
    return {
      needed: true,
      reason: storedLockfileHash
        ? "package-lock.json changed"
        : "dependency state file missing",
    };
  }

  return { needed: false, reason: null };
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: projectDir,
      stdio: "inherit",
    });

    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (signal) {
        process.kill(process.pid, signal);
        return;
      }

      resolve(code ?? 0);
    });
  });
}

export async function main() {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
  const lockfileContents = fs.readFileSync(lockfilePath, "utf8");
  const currentLockfileHash = hashLockfile(lockfileContents);
  const requiredPackages = getRequiredPackages(packageJson);
  const missingPackages = getMissingPackages(nodeModulesDir, requiredPackages);
  const storedLockfileHash = fs.existsSync(lockfileHashPath)
    ? fs.readFileSync(lockfileHashPath, "utf8").trim()
    : null;

  const installDecision = shouldInstallDependencies({
    currentLockfileHash,
    storedLockfileHash,
    missingPackages,
  });

  if (installDecision.needed) {
    console.log(`[dev-entrypoint] Running npm ci (${installDecision.reason})`);
    const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
    const installCode = await runCommand(npmCommand, ["ci"]);
    if (installCode !== 0) {
      process.exit(installCode);
    }
    fs.mkdirSync(nodeModulesDir, { recursive: true });
    fs.writeFileSync(lockfileHashPath, `${currentLockfileHash}\n`);
  } else {
    console.log("[dev-entrypoint] Dependencies are up to date");
  }

  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const devCode = await runCommand(npmCommand, [
    "run",
    "dev:next",
    "--",
    ...process.argv.slice(2),
  ]);
  process.exit(devCode);
}

const entrypointUrl = process.argv[1] ? pathToFileURL(process.argv[1]).href : null;
if (entrypointUrl === import.meta.url) {
  await main();
}
