import {getSetting, SELECT_WITH_ANY_TOOL} from "/scripts/settings/TouchSettings.js"
import {usesRegions} from "/scripts/templates/Templates.js"

/**
 * May the module, on its own, hover and select the placeables of the active layer with the tool that is on? Foundry only lets them be pressed
 * and selected in the select mode (a tap with a drawing tool is the start of a shape), and the module follows that, unless "Select canvas
 * objects in drawing modes" is on.
 *  - 14: the tool decides, with its flags: `interaction` lets placeables be pressed and hovered, `control` lets them be selected
 *    (PlaceableObject#isInteractable and #_canControl). Only the select tool has both: the tools that draw a region have `control` too, but
 *    only outside of Measured Template Mode, and never `interaction`. It is the same for drawings and for regions (templates).
 *  - 13: drawings are pressed and selected in the select (and the text) tool only (Drawing#_canControl). Templates have no select tool,
 *    and are not held back.
 * @param {"drawing"|"template"} kind
 */
export function toolAllowsSelecting(kind) {
  if (getSetting(SELECT_WITH_ANY_TOOL)) return true
  if (usesRegions()) {
    const tool = ui.controls.tool
    return !!tool?.interaction && !!tool?.control
  }
  return kind !== "drawing" || ["select", "text"].includes(game.activeTool)
}
