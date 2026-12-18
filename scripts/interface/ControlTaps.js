// A tap on a button of the scene controls leaves it hovered in the browser until something else is tapped: the browser makes up mouse
// events for the tap, and the hover that they give the button stays where the finger was (no script or stylesheet can take it back).
// So a finger on these buttons is held back from the browser: touchstart's default is prevented, and with it those mouse events and the
// click. The button shows that it is pressed while the finger is on it (touchvtt-pressed), and is clicked when the finger lifts over it.
// The pointer events still come, so whatever listens to them (the lighting of the controls, the lock of the interface while a finger is
// on the canvas) works as before. A mouse or a pen has its click as usual.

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
      // (Only a lone finger: with another one on the screen the interface may be locked, and the browser's own click is blocked then)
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
