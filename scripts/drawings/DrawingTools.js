import {addSceneControlButton} from "/scripts/foundry/SceneControls.js"
import {openDrawingDefaults} from "/scripts/drawings/DrawingHud.js"

// What Foundry has for the settings of drawings: 13 has a "configure" tool (it opens the DrawingConfig of the defaults), 14 the shared
// "togglePalette" tool of its placeables layers (PlaceablesLayer.TOGGLE_PALETTE). Both are replaced by the settings of TouchVTT (the
// buttons for the selected drawings, and the button for the defaults of new ones).
const FOUNDRY_SETTINGS_TOOLS = new Set(["configure", "togglePalette"])

export function installDrawingToolsControls(menuStructure) {
  const drawings = menuStructure.drawings
  if (drawings) {
    for (const name of Object.keys(drawings.tools)) {
      if (FOUNDRY_SETTINGS_TOOLS.has(name)) delete drawings.tools[name]
    }
  }

  addSceneControlButton(menuStructure, "drawings", {
    name: "touchDrawingDefaults",
    title: "Drawing Defaults",
    icon: "fas fa-sliders",
    button: true,
    onClick: () => openDrawingDefaults(),
    onChange: () => openDrawingDefaults(),
  })
}

// A safety net for the button of a Foundry that adds its palette after the controls have been collected: it is taken away from the
// drawings controls when they are shown
export function removeFoundryDrawingSettingsButtons() {
  if (!canvas.ready || !canvas.drawings?.active) return // the other layers keep their palette
  document.querySelectorAll("#scene-controls [data-tool]").forEach(button => {
    if (FOUNDRY_SETTINGS_TOOLS.has(button.dataset.tool)) (button.closest("li") ?? button).remove()
  })
}
