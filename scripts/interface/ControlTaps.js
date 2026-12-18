// The mouse events that the browser makes up for a tap leave the button hovered. So on the scene controls touchstart's default is
// prevented (no mouse events, no click): the button looks pressed while the finger is on it, and is clicked when it lifts over it.
// The pointer events still come.

const BUTTONS = "#scene-controls button.ui-control"
const PRESSED = "touchvtt-pressed"

let pressed = null // {button, id} of the finger that is on a button

function release() {
  pressed?.button.classList.remove(PRESSED)
  pressed = null
}

export function installControlTaps() {
  document.addEventListener(
    "touchstart",
    event => {
      // (A lone finger only: with another one the interface may be locked)
      const button = event.target.closest?.(BUTTONS)
      if (!button || event.touches.length > 1 || !event.cancelable) return
      event.preventDefault()
      release()
      pressed = {button, id: event.changedTouches[0].identifier}
      button.classList.add(PRESSED)
    },
    {capture: true, passive: false},
  )
  document.addEventListener(
    "touchend",
    event => {
      const touch = [...event.changedTouches].find(touch => touch.identifier === pressed?.id)
      if (!touch) return
      const {button} = pressed
      release()
      if (event.cancelable) event.preventDefault()
      if (button.contains(document.elementFromPoint(touch.clientX, touch.clientY))) button.click()
    },
    {capture: true, passive: false},
  )
  document.addEventListener("touchcancel", release, {capture: true})
}
