import {addSceneControlButton} from "../foundryvtt/FoundryUtils"
import {debugLog} from "../logic/DebugOverlay.js"
import {openDrawingDefaults} from "./DrawingHud.js"

// What Foundry has for the settings of drawings: 13 has a "configure" button, 14 a palette. Both are replaced by the settings of
// TouchVTT (the buttons for the selected drawings, and the button for the defaults of new ones).
// (Matched by name or by title: Foundry 14 calls its button "Palette", and 13 has a "configure" one titled "Drawing Configuration")
const FOUNDRY_SETTINGS_TOOLS = /palette|config/i

export function installDrawingToolsControls(menuStructure) {
  const drawings = menuStructure.drawings
  if (drawings) {
    debugLog("drawing tools: " + Object.entries(drawings.tools).map(([name, tool]) => `${name} (${tool.title})`).join(", "))
    for (const [name, tool] of Object.entries(drawings.tools)) {
      if (FOUNDRY_SETTINGS_TOOLS.test(name) || FOUNDRY_SETTINGS_TOOLS.test(tool?.title ?? "")) delete drawings.tools[name]
    }
  }

  addSceneControlButton(menuStructure, "drawings", {
    name: "touchDrawingDefaults",
    title: "Drawing Defaults",
    icon: "fas fa-sliders",
    button: true,
    onClick: () => openDrawingDefaults(),
    onChange: () => openDrawingDefaults()
  })
}

// Foundry can add its palette button after the controls have been collected: it is taken away from the drawings controls when they are shown
export function removeFoundryDrawingSettingsButtons() {
  if (!canvas.ready || !canvas.drawings?.active) return   // the other layers keep their palette
  document.querySelectorAll("#scene-controls [data-tool]").forEach(button => {
    if (button.dataset.tool === "touchDrawingDefaults") return
    const label = [button.dataset.tool, button.getAttribute("aria-label"), button.dataset.tooltip, button.title].join(" ")
    if (FOUNDRY_SETTINGS_TOOLS.test(label)) (button.closest("li") ?? button).remove()
  })
}
