// Scene controls are a record of groups (v13+), each with a record of tools
export function addSceneControlButton(menuStructure, category, button) {
  const menuCategory = menuStructure[category]
  if (menuCategory) {
    menuCategory.tools[button.name] = button
  }
}

/**
 * Selects a placeable and releases the others. With a drawing tool active Foundry doesn't allow it (Drawing#_canControl wants the select
 * or the text tool), so the select tool is on for the moment of the selection and the drawing tool right back on. (SceneControls#activate
 * is async, but it assigns the tool before its first await, which is what game.activeTool and _canControl read.) If the selection doesn't
 * survive that, the select tool stays on. Returns whether the placeable is selected.
 */
export function controlPlaceable(placeable, controlsGroup) {
  placeable.control({releaseOthers: true})
  if (placeable.controlled) return true
  const tool = game.activeTool
  const controls = ui.controls
  if (!tool || tool === "select" || typeof controls?.activate !== "function") return false
  const control = controls.control?.name ?? controlsGroup
  try {
    controls.activate({control, tool: "select"})
    placeable.control({releaseOthers: true})
    if (!placeable.controlled) {
      controls.activate({control, tool})
      return false
    }
    controls.activate({control, tool})
    if (!placeable.controlled) {
      controls.activate({control, tool: "select"})
      placeable.control({releaseOthers: true})
    }
  } catch (e) {
    // the tools stay as they are
  }
  return placeable.controlled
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
