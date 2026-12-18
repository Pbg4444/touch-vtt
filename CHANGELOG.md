# Changelog

## 3.0.0

The first version of this fork, compared with the last upstream release (Aioros' 2.3.13).

### New

- **Foundry 14**: runs on Foundry 13 and 14, including 14's regions.
- **Template and region buttons**: rotate, color and delete buttons appear next to where you tapped the selected template or region. Tapping the same spot again moves on to the next overlapping one.
- **Drawing buttons**: a delete button and a touch-friendly settings panel (line, fill, text) for the selected drawings. The same panel replaces Foundry's default drawing settings.
- **16-color palette** for templates and drawings, with an editor for the colors.
- **Select with any tool** (optional): a tap selects drawings, templates and regions without switching to the select tool first.
- **Token HUD delete button**, next to the rotation arrows.
- **Undo button** (Ctrl+Z) for everyone, and the GM's play/pause button, now below the layers of the scene controls.
- **One-finger scrolling** in windows, with a glide after a flick. It works in Firefox, which doesn't scroll windows by touch on its own.
- **Double taps in windows** count as double clicks even if your two taps land a little apart.
- **The interface lights up while you touch it** and fades back after a few seconds. It can also stay lit all the time.
- **Drag protection**: a finger that touches the canvas while another is dragging can't take over the drag.
- **UI scale** (experimental) for big screens, and a setting to hide Foundry's small screen warning.

### Improved

- **Settings for the whole table**: the GM sets the defaults for every player and can force the settings nobody should change, all in one panel. Settings that rarely need changing are in an Advanced section.
- **Gesture sensitivity** goes up to 200: above 100 the canvas moves further than your fingers. This replaces the calibration window.
- **Drag and drop by touch** drags the item itself, not its picture. It is now off by default, because it got in the way of scrolling, and can be turned on in the advanced settings.
- **Hover removal** also covers styles that load later.
- **Debug mode** logs to the browser console.

### Removed

- **Foundry 12** support.
- **Wall tools**.
- **Template eraser**: use the delete button next to the selected template instead.
- **Enlarged menu buttons**: use UI scale instead.
- **Measurement HUD** for the ruler.
