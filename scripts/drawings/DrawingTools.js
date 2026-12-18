import {addSceneControlButton} from "/scripts/foundry/SceneControls.js"
import {openDrawingDefaults} from "/scripts/drawings/DrawingHud.js"

// What Foundry has for the settings of drawings: 13 has a "configure" tool (it opens the DrawingConfig of the defaults), 14 the shared
// "togglePalette" tool of its placeables layers (PlaceablesLayer.TOGGLE_PALETTE). Both are replaced by the settings of TouchVTT (the
// buttons for the selected drawings, and the button for the defaults of new ones).
const FOUNDRY_SETTINGS_TOOLS = new Set(["configure", "togglePalette"])

export function installDrawingToolsControls(menuStructure) {
  for (const name of FOUNDRY_SETTINGS_TOOLS) delete menuStructure.drawings.tools[name]

  addSceneControlButton(menuStructure, "drawings", {
    name: "touchDrawingDefaults",
    title: "Drawing Defaults",
    icon: "fas fa-sliders",
    button: true,
    onChange: () => openDrawingDefaults(),
  })
}
