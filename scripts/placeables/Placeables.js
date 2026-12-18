import {wrapMethod} from "/scripts/foundry/LibWrapper.js"

let ownSelection = false

/**
 * Selects a placeable and releases the others, whatever tool is on: the tool stays as it is. Foundry only lets the tools that select do it
 * (13: Drawing#_canControl wants the select or the text tool; 14: PlaceableObject#control wants the placeable to be interactable, and
 * _canControl a tool with `control`), so for this selection those checks are left out (see installControlPlaceable): only the right to
 * change the placeable counts. Returns whether the placeable is selected.
 */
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

/**
 * Takes the hover look off a placeable, the way Foundry does when the pointer leaves it: PlaceableObject#_onHoverOut resets the layer's
 * hover (with the core setting "Left-Click to Release Objects" a click on the empty canvas wouldn't release the selection while the layer
 * thinks the pointer is over something), tells the hover hook and the placeables legend, and refreshes the placeable. It does nothing once
 * `hover` is false, so this has to be done while it is true: right after Foundry's hover in, or from a refresh that finds it hovered.
 */
export function clearHover(placeable) {
  if (placeable.hover) placeable._onHoverOut(null)
  placeable.hover = false
}
