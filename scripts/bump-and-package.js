const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const bumpType = process.argv[2] || "patch";
const versionFiles = [
  "package.json",
  "vss-extension.json",
  "vss-extension-dev.json"
];

function bumpVersion(version, type) {
  const parts = version.split(".").map(Number);

  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid semver: ${version}`);
  }

  if (type === "major") {
    parts[0] += 1;
    parts[1] = 0;
    parts[2] = 0;
  } else if (type === "minor") {
    parts[1] += 1;
    parts[2] = 0;
  } else if (type === "patch") {
    parts[2] += 1;
  } else {
    throw new Error(`Unknown bump type "${type}". Use patch, minor, or major.`);
  }

  return parts.join(".");
}

function updateVersion(fileName, newVersion) {
  const filePath = path.join(root, fileName);
  const content = JSON.parse(fs.readFileSync(filePath, "utf8"));
  content.version = newVersion;
  fs.writeFileSync(filePath, `${JSON.stringify(content, null, 2)}\n`);
}

const packageJsonPath = path.join(root, "package.json");
const currentVersion = JSON.parse(fs.readFileSync(packageJsonPath, "utf8")).version;
const newVersion = bumpVersion(currentVersion, bumpType);

for (const fileName of versionFiles) {
  updateVersion(fileName, newVersion);
}

console.log(`Bumped version: ${currentVersion} -> ${newVersion}`);
execSync("npm run package", { cwd: root, stdio: "inherit" });
