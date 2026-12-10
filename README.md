# TouchVTT

Touch screen support for Foundry VTT. If you have a tablet, a PC or a TV with a touch screen and want to play on Foundry, this
module is for you.

It is made for playing in person, with a touch device in the middle of the table to show the game, and for playing on the couch,
where a touch device is more convenient than a laptop.

Compatible with Foundry 13. Support for Foundry 14 is in progress (see Templates below): it is not tested yet.

## Features

### Moving around the map
- Pinch with two fingers to zoom and pan. If you prefer, zoom with two fingers and pan with three.
- The sensitivity of both gestures can be set.
- A finger that touches the canvas while another one is dragging doesn't take the drag over, so a held token stays put.
- [Lock View](https://foundryvtt.com/packages/LockView/) is supported: zooming and panning are off while the view is locked.

### Tokens
- Drag tokens with your finger, just as you would with a mouse.
- Tap an unowned token to target it, one or several at a time.
- Rotate a token with the arrow buttons that are added to its HUD (long-press the token to open it).
- Toggle snap to grid for token movement, and delete the selected token.

### Measuring
- A touch UI for the ruler: set waypoints and move your token along the measured path.

### Templates
- Place a pre-made template (a spell) and confirm, cancel or rotate it with a bar of buttons.
- Select a placed template to rotate it (cones and rays), change its color or delete it. On Foundry 13 you tap its source button.
- An eraser tool to delete templates with a tap.

On Foundry 14 templates are Scene Regions. The eraser is in the controls of the Region layer, and a placed region is selected by
tapping its area (only while Measured Template Mode is on, which it is for players by default). Where areas overlap, a tap picks
the smallest one, and tapping the same spot again moves on to the next bigger one.

### Walls and drawings
- Wall tools that work with touch: toggle chaining, undo the last wall and delete the selected wall.
- Delete the selected drawing.

### Windows and interface
- A long touch on the canvas is a right click, and a longer one is a ping. The same goes for anything else that you would
  right-click.
- Move windows, scroll their content with two fingers, scroll directories with draggable items and drag and drop with touch.
- A play/pause button for GMs and a UI scale (experimental).
- Foundry's warning that the window is too small can be hidden.

### For GMs
- Set the defaults of the settings for all players, or force a setting so that nobody can change it.

## Settings

Everything above can be adjusted in the module settings. Rarely needed settings (the limits of the sliders, distances and times
of the touch handling, the UI scale and debugging) are in an Advanced section at the end. A debug overlay shows the log messages
on the screen, for devices that have no developer console.

## Installation

In Foundry, open **Add-on Modules**, choose **Install Module** and paste the manifest URL:

```
https://github.com/Pbg4444/touch-vtt/releases/latest/download/module.json
```

## Compatibility with other modules

This module changes the behavior of several parts of Foundry by overriding many methods (especially wall and measurement controls).
It uses [libWrapper](https://foundryvtt.com/packages/lib-wrapper/) to stay compatible with other modules. If you suspect an
incompatibility, please install and activate libWrapper.

## Development

Everything runs through npm (Node 18 or newer). The scripts read `module.json` and the version of `package.json`.

```
npm ci                                  # once
npm run dev                             # builds into dist/, and again whenever a file changes
npm run release                         # builds into dist/ for a release
npm run package                         # release, and dist/touch-vtt.zip of it
npm version 3.0.1 --no-git-tag-version  # sets the version (package.json is the only place)
```

`dist` is the module as Foundry needs it: `module.json`, `README.md`, `LICENSE`, `templates/`, `styles/` and `scripts/`. Link it into
the modules folder of Foundry as `touch-vtt` to develop. A release is made by hand: run `npm run package`, then create a GitHub
release with `dist/touch-vtt.zip` and `dist/module.json`. `module.json` points to the latest release for both.

## About

TouchVTT was created by Oromis ([Oromis/touch-vtt](https://github.com/Oromis/touch-vtt)) and continued by Aioros
([Aioros/touch-vtt](https://github.com/Aioros/touch-vtt)). This repository carries it on from version 2.3.13. Neither of them is
active on this module any more: please do not contact them about it, and report problems in the
[issues](https://github.com/Pbg4444/touch-vtt/issues) here instead.

**Disclaimer:** the changes since version 2.3.13 were written with the help of AI (Claude, by Anthropic) and tested by hand in Foundry.
They may contain mistakes. The module is provided as is, without warranty, under the GPL-3.0 license.
