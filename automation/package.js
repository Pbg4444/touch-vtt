// Zips the module of the last release build: `npm run package` builds it first, and writes dist/touch-vtt.zip.
// The zip and dist/module.json are the two files of a GitHub release (module.json points to the latest release for both), so they are
// all that is left in dist afterwards.

const fs = require("node:fs")
const path = require("node:path")
const AdmZip = require("adm-zip")
const {version: moduleVersion} = require("./version.js")
const {outDir} = require("./out.js")

// (The rest of the folder is deleted: never the copy of the module that Foundry runs)
if (process.env.TOUCHVTT_OUT) throw new Error("`npm run package` works in dist/: unset TOUCHVTT_OUT")

const version = moduleVersion()
const dist = outDir()
const manifestPath = path.join(dist, "module.json")

if (!fs.existsSync(manifestPath)) throw new Error("Nothing to package: `npm run package` builds the release first")
const built = JSON.parse(fs.readFileSync(manifestPath, "utf8")).version
if (built !== version) throw new Error(`dist is version ${built}, module.json says ${version}: build it again`)

// The zip of an earlier run is not part of the module
for (const name of fs.readdirSync(dist)) if (name.endsWith(".zip")) fs.rmSync(path.join(dist, name))

const zip = new AdmZip()
zip.addLocalFolder(dist)
zip.writeZip(path.join(dist, "touch-vtt.zip"))

const keep = new Set(["module.json", "touch-vtt.zip"])
for (const name of fs.readdirSync(dist)) if (!keep.has(name)) fs.rmSync(path.join(dist, name), {recursive: true, force: true})

console.log(`dist/touch-vtt.zip and dist/module.json (version ${version})`)
