// The version of the module is the one in module.json (the file Foundry reads). package.json and package-lock.json follow it:
// `node automation/version.js` (run by `npm run dev`, `release` and `package`) copies it over.

const fs = require("node:fs")
const path = require("node:path")

const root = path.resolve(__dirname, "..")

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8"))
}

function version() {
  const {version} = readJson("module.json")
  if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version ?? ""))
    throw new Error(`module.json has no valid version (found: ${JSON.stringify(version)})`)
  return version
}

function writeJson(file, data) {
  fs.writeFileSync(path.join(root, file), JSON.stringify(data, null, 2) + "\n")
}

// Copies the version of module.json to package.json and package-lock.json. Returns the files that changed.
function syncPackageVersion() {
  const wanted = version()
  const changed = []
  const lockPath = path.join(root, "package-lock.json")
  for (const file of ["package.json", "package-lock.json"]) {
    if (file === "package-lock.json" && !fs.existsSync(lockPath)) continue
    const data = readJson(file)
    let dirty = false
    if (data.version !== wanted) {
      data.version = wanted
      dirty = true
    }
    if (data.packages?.[""] && data.packages[""].version !== wanted) {
      data.packages[""].version = wanted
      dirty = true
    }
    if (dirty) {
      writeJson(file, data)
      changed.push(file)
    }
  }
  return changed
}

module.exports = {version, syncPackageVersion}

if (require.main === module) {
  const changed = syncPackageVersion()
  console.log(`version ${version()}${changed.length ? ` (updated ${changed.join(", ")})` : ""}`)
}
