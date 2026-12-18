import {wrapMethod} from "/scripts/foundry/LibWrapper.js"

let ownSelection = false

// Selects a placeable alone, whatever tool is on (Foundry's tool checks are left out, see installControlPlaceable: only the right to
// change it counts). Returns whether it is selected.
export function controlPlaceable(placeable) {
  ownSelection = true
  try {
    placeable.control({releaseOthers: true, force: true}) // (force: 14 doesn't ask whether it is interactable)
  } finally {
    ownSelection = false
  }
  return placeable.controlled
}

// At "init", before the placeables are drawn
export function installControlPlaceable() {
  for (const placeable of ["Drawing", "Region"]) {
    wrapMethod(
      `foundry.canvas.placeables.${placeable}.prototype._canControl`,
      function (callOriginal, user, event) {
        if (ownSelection) return this.layer.active && !this.isPreview && this.document.canUserModify(user, "update")
        return callOriginal(user, event)
      },
      "MIXED",
    )
  }
}

// Takes the hover off a placeable the way Foundry does when the pointer leaves (the layer's hover too, or "Left-Click to Release Objects"
// wouldn't release on the empty canvas)
export function clearHover(placeable) {
  if (placeable.hover) placeable._onHoverOut(null)
  placeable.hover = false
}
