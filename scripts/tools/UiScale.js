import {getSetting, CORE_FUNCTIONALITY, UI_SCALE_SETTING, TEMPLATE_BUTTON_SIZE} from "../config/TouchSettings.js"

// The size in px that the stylesheet gives the buttons for templates
const TEMPLATE_BUTTON_STYLESHEET_SIZE = 56

// How many times as big the on-screen UI is: the stylesheet multiplies the sizes of TouchVTT's UI by it and zooms Foundry's
export function uiScale() {
  const scale = Number(getSetting(UI_SCALE_SETTING))
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}

// How many times as big the buttons for templates are, compared to the stylesheet: the UI scale and the size that was set
export function templateButtonScale() {
  const size = Number(getSetting(TEMPLATE_BUTTON_SIZE))
  return uiScale() * (Number.isFinite(size) && size > 0 ? size / TEMPLATE_BUTTON_STYLESHEET_SIZE : 1)
}

function setVariable(name, value) {
  if (value === 1) document.documentElement.style.removeProperty(name)
  else document.documentElement.style.setProperty(name, String(value))
}

// With the module off in this client nothing is scaled
export function applyUiScale() {
  const on = getSetting(CORE_FUNCTIONALITY)
  const scale = on ? uiScale() : 1
  setVariable("--touchvtt-ui-scale", scale)
  setVariable("--touchvtt-template-scale", on ? templateButtonScale() : 1)
  document.body.classList.toggle("touchvtt-ui-scaled", scale !== 1)
}
