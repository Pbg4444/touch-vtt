// Builds the whole module into dist/, a folder that is ready for Foundry: module.json, README.md, LICENSE, templates/, styles/
// and scripts/ (the layout of the zip of a release).
//   npm run dev      for development: rebuilds when a file changes
//   npm run release  for release: minified (see package.js for the zip)

const fs = require('node:fs')
const path = require('node:path')
const webpack = require('webpack')
const MiniCssExtractPlugin = require('mini-css-extract-plugin')
const {version} = require('../package.json')
const {outDir} = require('./out.js')

const root = path.resolve(__dirname, '..')
const {RawSource} = webpack.sources

// module.json with the version of package.json
function moduleJson() {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'module.json'), 'utf8'))
  manifest.version = version
  return JSON.stringify(manifest, null, 2) + '\n'
}

// Puts the files of the module that are not built next to the built ones
class ModuleFilesPlugin {
  apply(compiler) {
    const name = 'ModuleFilesPlugin'
    compiler.hooks.thisCompilation.tap(name, compilation => {
      compilation.hooks.processAssets.tap({name, stage: webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL}, () => {
        const templates = path.join(root, 'templates')
        const files = ['README.md', 'LICENSE', ...fs.readdirSync(templates).map(file => `templates/${file}`)]
        for (const file of files) {
          compilation.fileDependencies.add(path.join(root, file))
          compilation.emitAsset(file, new RawSource(fs.readFileSync(path.join(root, file))))
        }
        compilation.contextDependencies.add(templates)
        compilation.fileDependencies.add(path.join(root, 'module.json'))
        compilation.emitAsset('module.json', new RawSource(moduleJson()))
      })
    })
  }
}

module.exports = () => {
  return {
    context: root,
    entry: './scripts/touch-vtt.js',
    output: {
      path: outDir(),
      filename: 'scripts/touch-vtt.js',
      chunkFilename: 'scripts/[id].touch-vtt.js',
      clean: true,
    },
    plugins: [
      new MiniCssExtractPlugin({filename: 'styles/touch-vtt.css'}),
      // Shown in the debug overlay, so a build can be told from another
      new webpack.DefinePlugin({BUILD_VERSION: JSON.stringify(version)}),
      new ModuleFilesPlugin(),
    ],
    module: {
      rules: [
        {
          test: /\.css$/i,
          use: [MiniCssExtractPlugin.loader, 'css-loader'],
        },
      ],
    },
  }
}
