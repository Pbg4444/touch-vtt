# TouchVTT

Touch screen support for Foundry VTT. If you have a tablet, a PC or a TV with a touch screen and want to play on Foundry, this module is for you.

It is made for playing in person, with a touch device in the middle of the table to show the game, and for playing on the couch, where a touch device is more convenient than a laptop.

Compatible with Foundry 13 and 14. Vesion 12 and older are not offically supported due to the UI rework, but the core logic should work just fine.

## Features

### Moving around the map
- Pinch with two fingers to zoom and pan. If you prefer, zoom with two fingers and pan with three.
- The sensitivity of both gestures can be set.
- A finger that touches the canvas while another one is dragging doesn't take the drag over, so a held token stays put.

### Tokens
- Drag tokens with your finger, just as you would with a mouse.
- Tap an unowned token to target it, one or several at a time.
- Rotate a token with the arrow buttons that are added to its HUD.
- Toggle snap to grid for token movement, and delete the selected token.

### Templates/Regions and drawings
- Draw and place templates/regions as you would on PC. You can also move and resize already placed ones.
- A configure and delete button for the selected drawing. The settings are a simplifed, touch screen friendly version of the v14 drawing palate
- A color palete, delete and rotate button for the selected template/region and cancel/confirm buttons for messured templates

### Windows and interface
- A long touch on the canvas is a right click, and a longer one is a ping. The same goes for anything else that you would right-click.
- Move windows, scroll their content with two fingers, scroll directories with draggable items and drag and drop with touch.
- A play/pause button for GMs and a UI scale factor (experimental).
- Foundry's warning that the display is too small can be hidden.

## Settings

Everything above can be adjusted in the module settings. Rarely needed settings (the limits of the sliders, distances and times of the touch handling, random contants and debugging) are in an Advanced section at the end. As a GM you can also set the defaults of the settings for newly connecting players, or force a setting so that nobody can change it.

## Installation

In Foundry, open **Add-on Modules**, choose **Install Module** and paste the manifest URL:

```
https://github.com/Pbg4444/touch-vtt-enhanced/releases/latest/download/module.json
```

## Development

Everything runs through npm (Node 18 or newer). The scripts read `module.json` and the version of `package.json`.

```
npm ci          # install packages once

npm run dev     # builds into dist/ and rebuilds whenever a file changes
npm run release # builds into dist/ for a release
npm run package # release, and dist/touch-vtt.zip of it
```

To build straight into the modules folder of Foundry instead, set `TOUCHVTT_OUT` to its `touch-vtt` folder (for example `TOUCHVTT_OUT=/path/to/Data/modules/touch-vtt npm run dev`). `dist` is the module as Foundry needs it: `module.json`, `README.md`, `LICENSE`, `templates/`, `styles/` and `scripts/`, so you can also just use a symlink.  

## About

TouchVTT was created by Oromis ([Oromis/touch-vtt](https://github.com/Oromis/touch-vtt)) and continued by Aioros ([Aioros/touch-vtt](https://github.com/Aioros/touch-vtt)). This repository carries it on from version 3.0. Neither of them is active on this module any more: please do not contact them about it, and report problems in the [issues](https://github.com/Pbg4444/touch-vtt/issues) here instead.

**Disclaimer:** the changes since version 3.0 were written with the help of AI (Claude) and tested by hand in Foundry. They may contain mistakes. The module is provided as is, without warranty, under the GPL-3.0 license.