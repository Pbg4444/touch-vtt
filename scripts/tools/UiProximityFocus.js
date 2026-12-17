import {getSetting, UI_ALWAYS_FOCUSED} from "../config/TouchSettings.js"

// Foundry fades parts of its interface (.faded-ui) until the pointer is in their area, and there is no pointer on a touch screen. So
// a finger that lands within RANGE px of one of these areas lights it up, and it stays lit until a finger lands farther away than that
// (see the styles: with an area not lit, the hover that the browser keeps on what was tapped has no effect either).
// "Keep the interface buttons focused" lights them up all the time instead.
const RANGE = 100
const AREAS = [
  ["#touch-vtt-controls", "#scene-controls"],   // on the left
  ["#sidebar-tabs"],                            // on the right
]
const CLASS = "touchvtt-focused"

function areaBox(selectors) {
  const rects = selectors
    .map(selector => document.querySelector(selector)?.getBoundingClientRect())
    .filter(rect => rect && rect.width > 0 && rect.height > 0)
  if (rects.length === 0) return null
  return {
    left: Math.min(...rects.map(rect => rect.left)), right: Math.max(...rects.map(rect => rect.right)),
    top: Math.min(...rects.map(rect => rect.top)), bottom: Math.max(...rects.map(rect => rect.bottom)),
  }
}

function setLit(selectors, lit) {
  for (const selector of selectors) document.querySelector(selector)?.classList.toggle(CLASS, lit)
}

export function installUiProximityFocus() {
  window.addEventListener("pointerdown", evt => {
    if (evt.pointerType !== "touch" || getSetting(UI_ALWAYS_FOCUSED)) return
    for (const selectors of AREAS) {
      const box = areaBox(selectors)
      const near = !!box && evt.clientX >= box.left - RANGE && evt.clientX <= box.right + RANGE
        && evt.clientY >= box.top - RANGE && evt.clientY <= box.bottom + RANGE
      setLit(selectors, near)
    }
  }, {capture: true, passive: true})
}
