import {getSetting, CORE_FUNCTIONALITY, UI_SCALE_SETTING, ZOOM_BUTTONS, UI_ALWAYS_FOCUSED} from "/scripts/settings/TouchSettings.js"

// The stylesheet sizes the buttons next to templates and drawings for 56px, and the buttons are made 36px (the size of Foundry's own
// HUD buttons) at the start
const BUTTON_STYLESHEET_SIZE = 56
const BUTTON_SIZE = 36

// How many times as big the on-screen UI is: the stylesheet multiplies the sizes of TouchVTT's UI by it and zooms Foundry's interface
export function uiScale() {
  const scale = Number(getSetting(UI_SCALE_SETTING))
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}

// How many times as big the settings window of drawings is, compared to the stylesheet (it doesn't follow the zoom)
function panelScale() {
  return (uiScale() * BUTTON_SIZE) / BUTTON_STYLESHEET_SIZE
}

// How many times as big the buttons next to templates and drawings are, compared to the stylesheet. Like the token HUD, they can follow the
// zoom of the canvas
export function templateButtonScale() {
  const zoom = canvas?.stage?.scale?.x
  return panelScale() * (getSetting(ZOOM_BUTTONS) && Number.isFinite(zoom) && zoom > 0 ? zoom : 1)
}

function setVariable(name, value) {
  const current = document.documentElement.style.getPropertyValue(name)
  if (value === 1) {
    if (current) document.documentElement.style.removeProperty(name)
  } else if (current !== String(value)) {
    document.documentElement.style.setProperty(name, String(value))
  }
}

// Called as the buttons are placed (the zoom may have changed)
export function applyButtonScale() {
  setVariable("--touchvtt-template-scale", getSetting(CORE_FUNCTIONALITY) ? templateButtonScale() : 1)
}

// With the module off in this client nothing is scaled
export function applyUiScale() {
  const on = getSetting(CORE_FUNCTIONALITY)
  const scale = on ? uiScale() : 1
  setVariable("--touchvtt-ui-scale", scale)
  setVariable("--touchvtt-panel-scale", on ? panelScale() : 1)
  applyButtonScale()
  document.body.classList.toggle("touchvtt-ui-scaled", scale !== 1)
  document.body.classList.toggle("touchvtt-ui-solid", on && getSetting(UI_ALWAYS_FOCUSED))
}
