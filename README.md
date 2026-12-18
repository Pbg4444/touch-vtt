# TouchVTT

Adds touch screen support to FoundryVTT. If want to use Foundry on tablet, a PC or a TV equipped with a touch monitor or an IR frame, this module is for you!

Compatible with Foundry 13 and 14. Version 12 and older are not officially supported, but the core logic should still work.

## Features

### Canvas
- Pinch with two fingers to zoom and pan, or zoom with two and pan with three. Both sensitivities can be set.
- A finger that touches the canvas while another one is dragging does not take the drag over, so a held token stays put.
- A long touch is a right click, a longer one is a ping. The same goes for anything else you would right-click.

### Tokens
- Drag tokens with your finger. Snap to grid can be toggled in the token controls.
- Tap a token you don't own to target it (one or several).
- The token HUD gets arrow buttons to rotate the token and a delete button.

### Templates, regions and drawings
- Draw and place templates and regions as on a PC, and move and resize placed ones.
- Buttons next to the selected template or region: rotate, color, delete. Confirm, rotate and cancel buttons while one is being placed.
- Buttons next to the selected drawings: delete and a touch friendly version of the Foundry 14 drawing settings (line, fill, text). It also replaces the default drawing settings.
- Colors come from a palette of 16 frequent colors, which you can edit.

### Interface
- Move windows, scroll their content with two fingers,, and drag and drop with touch.
- A play/pause button for the GM, and an undo button (Ctrl+Z) in the top left.
- Foundry's small screen warning can be hidden, and the interface can be scaled for a big screen (experimental).

## Settings

All features can be adjusted in the module settings. The ones that rarely need changing (timings and distances of the touch handling, debugging) are in the Advanced section at the end. As a GM you can set the defaults of the settings for players and force the ones nobody should change.

## Installation

In Foundry, open **Add-on Modules**, choose **Install Module** and paste the manifest URL:

```
https://github.com/Pbg4444/touch-vtt/releases/latest/download/module.json
```

## Development

Node 18 or newer. The version of the module is the one in `module.json`; `package.json` follows it.

```
npm ci          # install packages once

npm run dev     # builds into dist/ and rebuilds whenever a file changes
npm run release # builds into dist/ for a release
npm run package # release, and dist/touch-vtt.zip of it

npm run lint    # ESLint
npm run format  # Prettier (format:check only checks)
```

To build into the modules folder of Foundry instead, set `TOUCHVTT_OUT` to its `touch-vtt` folder (for example `TOUCHVTT_OUT=/path/to/Data/modules/touch-vtt npm run dev`). `dist` is the module as Foundry needs it, so a symlink works too.

### Code layout

`scripts/touch-vtt.js` is the entry point: it registers the hooks and wires everything together. The rest is sorted by what it is about:

| Folder        | What is in it                                                                                      |
| ------------- | -------------------------------------------------------------------------------------------------- |
| `settings/`   | the module settings, the GM's defaults for them, the color palette and its editor                  |
| `foundry/`    | thin helpers around Foundry (libWrapper, the canvas, scene controls, users, modules)               |
| `input/`      | touch handling: pointer events, gestures, taps, window dragging, drag and drop                     |
| `canvas/`     | features of the canvas and the token HUD: snap, eraser, wall chaining, targeting, rotation arrows  |
| `drawings/`   | the buttons next to selected drawings, their settings window, the defaults for new ones            |
| `templates/`  | the buttons next to selected templates and regions, and the ones for a template being placed       |
| `placeables/` | what the drawing and template buttons share: selection rules, the hold on a drag preview           |
| `interface/`  | the interface of Foundry: scale, fading, hover, top left buttons, warnings, the debug overlay      |

### Code style

- Prettier formats the code (no semicolons, double quotes, 2 spaces, 140 columns) and ESLint checks it: run `npm run format` and `npm run lint` before a commit.
- Imports are always from the root of the project and with the extension: `import {getSetting} from "/scripts/settings/TouchSettings.js"`. Never relative.
- Files are named after what they export: a class or a main function in `PascalCase.js`. Comments are `//` lines in plain sentences that say why, not what.

## About

TouchVTT was created by Oromis ([Oromis/touch-vtt](https://github.com/Oromis/touch-vtt)) and continued by Aioros ([Aioros/touch-vtt](https://github.com/Aioros/touch-vtt)). This repository carries it on from version 3.0. Neither of them is active on this module any more: please do not contact them about it, and report problems in the [issues](https://github.com/Pbg4444/touch-vtt/issues) here instead.

**Disclaimer:** the changes since version 3.0 were written with the help of AI (Claude) and tested by hand in Foundry. They may contain mistakes. The module is provided as is, without warranty, under the GPL-3.0 license.
