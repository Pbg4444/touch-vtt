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
 * Takes the hover look off a placeable. Foundry's own hover out does nothing once `hover` is false, and would leave the layer pointing at
 * it: with the core setting "Left-Click to Release Objects" a click on the empty canvas then wouldn't release the selection (the layer
 * thinks the pointer is over something).
 */
export function clearHover(placeable) {
  placeable.hover = false
  if (placeable.layer?.hover === placeable) placeable.layer.hover = null
}
