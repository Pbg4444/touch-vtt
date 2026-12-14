import {getSetting, UNDO_BUTTON} from "../config/TouchSettings"

// The buttons in the top left, above the scene controls: play/pause for the GM and undo, next to each other
export function installUtilityControls() {
  document.querySelector("#touch-vtt-controls")?.remove()
  const controls = document.createElement("div")
  controls.id = "touch-vtt-controls"
  controls.classList.add("faded-ui")

  const buttons = []
  if (game.user.isGM) buttons.push(pauseButton())
  if (getSetting(UNDO_BUTTON)) buttons.push(undoButton())
  if (!buttons.length) return
  controls.append(...buttons)

  document.getElementById("scene-controls")?.before(controls)
}

function button(icon, title) {
  const element = document.createElement("button")
  element.type = "button"
  element.classList.add("control", "ui-control")
  element.dataset.tooltip = title
  element.setAttribute("aria-label", title)
  const i = document.createElement("i")
  i.classList.add("fas", icon)
  element.append(i)
  return {element, icon: i}
}

function pauseButton() {
  const {element, icon} = button(game.paused ? "fa-play" : "fa-pause", "Play / Pause")
  icon.id = "touch-vtt-togglepause"
  element.addEventListener("click", () => {
    if (game.paused) icon.classList.replace("fa-play", "fa-pause")
    else icon.classList.replace("fa-pause", "fa-play")
    game.togglePause(!game.paused, {broadcast: true})
  })
  return element
}

// Presses Ctrl+Z, like the keyboard does: Foundry's keybinding for undo
function undoButton() {
  const {element} = button("fa-rotate-left", "Undo")
  element.addEventListener("click", () => {
    const init = {key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true, view: window}
    document.body.dispatchEvent(new KeyboardEvent("keydown", init))
    document.body.dispatchEvent(new KeyboardEvent("keyup", init))
  })
  return element
}
