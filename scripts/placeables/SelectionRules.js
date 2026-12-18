import {getSetting, SELECT_WITH_ANY_TOOL} from "/scripts/settings/TouchSettings.js"
import {usesRegions} from "/scripts/templates/Templates.js"

// May the module hover and select placeables with the tool that is on? As Foundry does it (unless "Select canvas objects in drawing modes"):
// 14 by the tool's `interaction` and `control` flags, 13 drawings with the select and text tools only, templates always.
// kind: "drawing" or "template"
export function toolAllowsSelecting(kind) {
  if (getSetting(SELECT_WITH_ANY_TOOL)) return true
  if (usesRegions()) {
    const tool = ui.controls.tool
    return !!tool?.interaction && !!tool?.control
  }
  return kind !== "drawing" || ["select", "text"].includes(game.activeTool)
}
