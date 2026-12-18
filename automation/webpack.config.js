// Builds the whole module into dist/, a folder that is ready for Foundry: module.json, README.md, LICENSE, templates/, styles/
// and scripts/ (the layout of the zip of a release).
//   npm run dev      for development: rebuilds when a file changes
//   npm run release  for release: minified (see package.js for the zip)

const fs = require("node:fs")
const path = require("node:path")
const webpack = require("webpack")
const MiniCssExtractPlugin = require("mini-css-extract-plugin")
const {version: moduleVersion} = require("./version.js")
const {outDir} = require("./out.js")

const root = path.resolve(__dirname, "..")
const {RawSource} = webpack.sources

const version = moduleVersion()
const manifest = JSON.parse(fs.readFileSync(path.join(root, "module.json"), "utf8"))

// Puts the files of the module that are not built next to the built ones
class ModuleFilesPlugin {
  apply(compiler) {
    const name = "ModuleFilesPlugin"
    compiler.hooks.thisCompilation.tap(name, compilation => {
      compilation.hooks.processAssets.tap({name, stage: webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL}, () => {
        const templates = path.join(root, "templates")
        const files = ["README.md", "LICENSE", ...fs.readdirSync(templates).map(file => `templates/${file}`)]
        for (const file of files) {
          compilation.fileDependencies.add(path.join(root, file))
          compilation.emitAsset(file, new RawSource(fs.readFileSync(path.join(root, file))))
        }
        compilation.contextDependencies.add(templates)
        compilation.fileDependencies.add(path.join(root, "module.json"))
        compilation.emitAsset("module.json", new RawSource(fs.readFileSync(path.join(root, "module.json"))))
      })
    })
  }
}

module.exports = () => {
  return {
    context: root,
    entry: "./scripts/touch-vtt.js",
    output: {
      path: outDir(),
      filename: "scripts/touch-vtt.js",
      chunkFilename: "scripts/[id].touch-vtt.js",
      clean: true,
    },
    plugins: [
      new MiniCssExtractPlugin({filename: "styles/touch-vtt.css"}),
      // What the scripts know of module.json. (The version is shown in the debug overlay, so a build can be told from another)
      new webpack.DefinePlugin({
        MODULE_NAME: JSON.stringify(manifest.id),
        MODULE_DISPLAY_NAME: JSON.stringify(manifest.title),
        BUILD_VERSION: JSON.stringify(version),
      }),
      new ModuleFilesPlugin(),
    ],
    module: {
      // An import of something that its module doesn't export is an error of the build, not a silent undefined
      parser: {javascript: {strictExportPresence: true}},
      rules: [
        {
          test: /\.css$/i,
          use: [MiniCssExtractPlugin.loader, "css-loader"],
        },
      ],
    },
  }
}
