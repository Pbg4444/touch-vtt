// Where the module is built: dist/, or the folder in the environment variable TOUCHVTT_OUT (for example the touch-vtt folder in the
// modules folder of Foundry: `TOUCHVTT_OUT=/path/to/Data/modules/touch-vtt npm run dev`). Webpack empties that folder before each
// build and removes the files that are no longer part of the module, so nothing of an old version is left in place.

const fs = require("node:fs")
const path = require("node:path")

function outDir() {
  const root = path.resolve(__dirname, "..")
  const out = process.env.TOUCHVTT_OUT ? path.resolve(process.env.TOUCHVTT_OUT) : path.join(root, "dist")
  if (out === root || root.startsWith(out + path.sep)) throw new Error(`TOUCHVTT_OUT (${out}) holds this repository: it would be emptied`)
  // Emptying a folder is only done for a folder of this module (or an empty one), not for any folder that was typed wrong
  if (process.env.TOUCHVTT_OUT && fs.existsSync(out) && fs.readdirSync(out).length > 0) {
    let id = null
    try {
      id = JSON.parse(fs.readFileSync(path.join(out, "module.json"), "utf8")).id
    } catch (e) {
      // no module.json
    }
    if (id !== "touch-vtt")
      throw new Error(`TOUCHVTT_OUT (${out}) is not empty and is not a touch-vtt module folder: it would not be emptied`)
  }
  return out
}

module.exports = {outDir}
