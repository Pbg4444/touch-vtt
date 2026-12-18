import {getSetting, UNDO_BUTTON} from "/scripts/settings/TouchSettings.js"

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

// What a button does when it is pressed. A tap on a button leaves it hovered in the browser until something else is tapped (a hover that no
// script can take back: the browser puts it right again where the finger was), unless the browser never hears of the tap, which is how the
// touches on the canvas are kept clear of it. So a touch is held back from the browser (touchstart's default is prevented, and with it the
// mouse events and the click that would follow) and the button does its work when the finger is lifted over it. A mouse or a pen has the click.
function onPress(element, action) {
  element.addEventListener("click", action)
  element.addEventListener(
    "touchstart",
    event => {
      if (event.touches.length > 1 || !event.cancelable) return
      event.preventDefault()
      element.classList.add("touch-pressed")
    },
    {passive: false},
  )
  element.addEventListener(
    "touchend",
    event => {
      element.classList.remove("touch-pressed")
      if (!event.cancelable) return
      event.preventDefault()
      const touch = event.changedTouches[0]
      if (touch && element.contains(document.elementFromPoint(touch.clientX, touch.clientY))) action()
    },
    {passive: false},
  )
  element.addEventListener("touchcancel", () => element.classList.remove("touch-pressed"))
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
  onPress(element, () => {
    if (game.paused) icon.classList.replace("fa-play", "fa-pause")
    else icon.classList.replace("fa-pause", "fa-play")
    game.togglePause(!game.paused, {broadcast: true})
  })
  return element
}

// Presses Ctrl+Z, like the keyboard does: Foundry's keybinding for undo
function undoButton() {
  const {element} = button("fa-rotate-left", "Undo")
  onPress(element, () => {
    // Foundry ignores the keybindings while an input has the keyboard focus (KeyboardManager#hasFocus). A tap that is held back from the
    // browser (see onPress) doesn't move the focus away from, say, the chat input, as a click on a button would: so it is taken off by hand.
    if (game.keyboard?.hasFocus) document.activeElement?.blur?.()
    const init = {
      key: "z",
      code: "KeyZ",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
      view: window,
    }
    document.body.dispatchEvent(new KeyboardEvent("keydown", init))
    document.body.dispatchEvent(new KeyboardEvent("keyup", init))
  })
  return element
}
