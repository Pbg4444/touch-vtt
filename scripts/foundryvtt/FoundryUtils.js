// Scene controls are a record of groups (v13+), each with a record of tools
export function addSceneControlButton(menuStructure, category, button) {
  const menuCategory = menuStructure[category]
  if (menuCategory) {
    menuCategory.tools[button.name] = button
  }
}

/**
 * Selects a placeable and releases the others. With a drawing tool active Foundry doesn't allow it, so the select tool is on for the
 * moment of the selection and the drawing tool right back on. If the selection doesn't survive that, the select tool stays on.
 * Returns whether the placeable is selected.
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
