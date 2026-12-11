// Empties the folder that the module is built into (see out.js): everything in it, not only what the next build changes.
// `npm run dev` and `npm run release` run this first. The folder itself stays (it can be a link into the modules folder of Foundry).

const fs = require('node:fs')
const path = require('node:path')
const {outDir} = require('./out.js')

const out = outDir()
if (fs.existsSync(out)) {
  for (const name of fs.readdirSync(out)) fs.rmSync(path.join(out, name), {recursive: true, force: true})
}
console.log(`${out} is empty`)
