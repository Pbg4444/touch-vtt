# Changelog

### New

- **Foundry 14**: runs on Foundry 13 and 14, including 14's regions.
- **Template and region buttons**: rotate, color and delete buttons appear next to where you tapped the selected template or region. Tapping the same spot again moves on to the next overlapping one.
- **Drawing buttons**: a delete button and a touch-friendly settings panel (line, fill, text) for the selected drawings. The same panel replaces Foundry's default drawing settings.
- **16-color palette** for templates and drawings, with an editor for the colors.
- **Select with any tool** (optional): a tap selects drawings, templates and regions without switching to the select tool first.
- **Token HUD delete button**, next to the rotation arrows.
- **Waypoints by touch** (optional): while you drag a token, tap with another finger to drop a waypoint where the token is, double tap to remove the last one.
- **Undo button** (Ctrl+Z) for everyone, and the GM's play/pause button, now below the layers of the scene controls.
- **One-finger scrolling** in windows and the sidebar, with a glide after a flick. It works in Firefox, which doesn't scroll windows by touch on its own.
- **Double taps on the canvas** count as double clicks even if your two taps land a little apart, and get twice as long as a mouse (half a second, adjustable).
- **The interface lights up while you touch it** and fades back after a few seconds. It can also stay lit all the time.
- **Drag protection**: a finger that touches the canvas while another is dragging can't take over the drag.
- **UI scale** (experimental) for big screens. Foundry's small screen warning is hidden.

### Improved

- **Settings for the whole table**: the GM sets the defaults for every player and can force the settings nobody should change, all in one panel. Settings that rarely need changing are in an Advanced section.
- **Gesture sensitivity** goes up to 200: above 100 the canvas moves further than your fingers. This replaces the calibration window.
- **Drag and drop by touch** drags the item itself, not its picture. It is now off by default, because it got in the way of scrolling, and can be turned on in the advanced settings.
- **Hover removal** also covers styles that load later.
- **Debug mode** logs to the browser console.
