// After a tap on a button of the interface the browser keeps that button hovered. Touches on the canvas are prevented, so the browser
// never hears of them and never moves the hover to the canvas: the button looks hovered until something else of the interface is tapped.
// Whatever is hovered (except what holds the canvas) ignores the pointer for a moment, so that the browser looks again at what is there.
export function releaseStickyHover() {
  const board = document.getElementById("board")
  const hovered = [...document.querySelectorAll(":hover")]
    .filter(element => element !== document.documentElement && element !== document.body && element !== board && !element.contains(board))
  if (hovered.length === 0) return
  const before = hovered.map(element => element.style.pointerEvents)
  for (const element of hovered) element.style.pointerEvents = "none"
  void document.body.offsetHeight   // the layout is made with that, which is what makes the browser look again
  requestAnimationFrame(() => requestAnimationFrame(() => {
    hovered.forEach((element, index) => { element.style.pointerEvents = before[index] })
  }))
}
