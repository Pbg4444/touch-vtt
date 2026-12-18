import {getSetting, CORE_FUNCTIONALITY, UI_SCALE_SETTING, ZOOM_BUTTONS, UI_ALWAYS_FOCUSED} from "/scripts/settings/TouchSettings.js"

// The stylesheet sizes the buttons next to templates and drawings for 56px; at scale 1 they are 36px, like Foundry's HUD buttons
const BUTTON_STYLESHEET_SIZE = 56
const BUTTON_SIZE = 36

export function uiScale() {
  return getSetting(UI_SCALE_SETTING)
}

// Of the drawing settings window, compared to the stylesheet
function panelScale() {
  return (uiScale() * BUTTON_SIZE) / BUTTON_STYLESHEET_SIZE
}

// Of the buttons next to templates and drawings, compared to the stylesheet (they can follow the zoom)
export function templateButtonScale() {
  return panelScale() * (getSetting(ZOOM_BUTTONS) && canvas.ready ? canvas.stage.scale.x : 1)
}

function setVariable(name, value) {
  const current = document.documentElement.style.getPropertyValue(name)
  if (value === 1) {
    if (current) document.documentElement.style.removeProperty(name)
  } else if (current !== String(value)) {
    document.documentElement.style.setProperty(name, String(value))
  }
}

export function applyButtonScale() {
  setVariable("--touchvtt-template-scale", getSetting(CORE_FUNCTIONALITY) ? templateButtonScale() : 1)
}

export function applyUiScale() {
  const on = getSetting(CORE_FUNCTIONALITY)
  const scale = on ? uiScale() : 1
  setVariable("--touchvtt-ui-scale", scale)
  setVariable("--touchvtt-panel-scale", on ? panelScale() : 1)
  applyButtonScale()
  document.body.classList.toggle("touchvtt-ui-scaled", scale !== 1)
  document.body.classList.toggle("touchvtt-ui-solid", on && getSetting(UI_ALWAYS_FOCUSED))
}
