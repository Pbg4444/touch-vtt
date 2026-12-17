// After a tap of a button of the interface the browser keeps it hovered until something else is tapped. A moment after every touch
// that is over (and if no other finger is down) what is still hovered is let go.
export function installStickyHoverRelease() {
  const down = new Set()
  window.addEventListener("pointerdown", evt => {
    if (evt.pointerType === "touch") down.add(evt.pointerId)
  }, {capture: true, passive: true})
  const up = evt => {
    if (evt.pointerType !== "touch") return
    down.delete(evt.pointerId)
    setTimeout(() => {
      if (down.size === 0) releaseStickyHover()
    }, 400)
  }
  window.addEventListener("pointerup", up, {capture: true, passive: true})
  window.addEventListener("pointercancel", up, {capture: true, passive: true})
}
