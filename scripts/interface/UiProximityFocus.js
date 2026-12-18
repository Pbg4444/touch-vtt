import {getSetting, UI_ALWAYS_FOCUSED} from "/scripts/settings/TouchSettings.js"

// Foundry fades parts of its interface (.faded-ui) until the pointer is over them. With a finger, the area it lands on lights up until a
// finger lands elsewhere or none has touched for FADE_AFTER_MS. The side areas light up from RANGE px away, the rest (the innermost faded
// part) only when pressed. "Keep the interface buttons focused" keeps them all lit.
const RANGE = 100
const SIDES = [
  ["#scene-controls"], // on the left
  ["#sidebar-tabs"], // on the right
]
const CLASS = "touchvtt-focused"
const FADE_AFTER_MS = 4000

let fadeTimer = null

function unlightAll() {
  for (const element of document.querySelectorAll(`.${CLASS}`)) element.classList.remove(CLASS)
}

// From the last finger that lifted
function restartFadeTimer() {
  clearTimeout(fadeTimer)
  fadeTimer = setTimeout(unlightAll, FADE_AFTER_MS)
}

function areaBox(selectors) {
  const rects = selectors
    .map(selector => document.querySelector(selector)?.getBoundingClientRect())
    .filter(rect => rect && rect.width > 0 && rect.height > 0)
  if (rects.length === 0) return null
  return {
    left: Math.min(...rects.map(rect => rect.left)),
    right: Math.max(...rects.map(rect => rect.right)),
    top: Math.min(...rects.map(rect => rect.top)),
    bottom: Math.max(...rects.map(rect => rect.bottom)),
  }
}

function setLit(selectors, lit) {
  for (const selector of selectors) document.querySelector(selector)?.classList.toggle(CLASS, lit)
}

// Is the press within range of the box that the elements make together?
function isNear(selectors, evt) {
  const box = areaBox(selectors)
  return (
    !!box &&
    evt.clientX >= box.left - RANGE &&
    evt.clientX <= box.right + RANGE &&
    evt.clientY >= box.top - RANGE &&
    evt.clientY <= box.bottom + RANGE
  )
}

export function installUiProximityFocus() {
  window.addEventListener(
    "pointerdown",
    evt => {
      if (evt.pointerType !== "touch" || getSetting(UI_ALWAYS_FOCUSED)) return
      clearTimeout(fadeTimer)
      const sides = new Set()
      for (const selectors of SIDES) {
        setLit(selectors, isNear(selectors, evt))
        for (const selector of selectors) sides.add(document.querySelector(selector))
      }
      const pressed = evt.target.closest(".faded-ui")
      for (const element of document.querySelectorAll(".faded-ui")) {
        if (!sides.has(element)) element.classList.toggle(CLASS, element === pressed)
      }
    },
    {capture: true, passive: true},
  )
  for (const type of ["pointerup", "pointercancel"]) {
    window.addEventListener(
      type,
      evt => {
        if (evt.pointerType === "touch" && !getSetting(UI_ALWAYS_FOCUSED)) restartFadeTimer()
      },
      {capture: true, passive: true},
    )
  }
}
