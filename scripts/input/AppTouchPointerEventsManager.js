import TouchPointerEventsManager from "/scripts/input/TouchPointerEventsManager.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"

const GLIDE_START = 0.5 // px/ms the fingers must still move at when lifted for the scroll to glide on (as in Firefox)
const GLIDE_STOP = 0.05 // px/ms
const GLIDE_DECAY = 0.95 // of the speed every 16ms
const RELEASE_MS = 100 // the moves the release speed is measured over
const REST_MS = 50 // fingers that did not move for this long before lifting were resting

class AppTouchPointerEventsManager extends TouchPointerEventsManager {
  constructor(selector) {
    super(selector)
    this.selector = selector
    this.installScroll()
  }

  contextMenuCanceler(e) {
    e.preventDefault()
    e.stopPropagation()
  }

  onStartMultiTouch(event) {
    dispatchModifiedEvent(event, "pointerup")
  }

  // Two fingers on a window scroll it, and it goes on with the fingers that are left until the last one lifts. The browser does not:
  // Firefox does not pan windows by touch at all, and touch-action: none keeps Chromium from it.
  // Each finger moves the scroll by its share: nothing jumps when a finger lands or lifts.
  installScroll() {
    const fingers = new Map() // pointerId -> clientY, of every finger on the page (a finger can lift outside the window)
    let scroll = null // {element, top, moves: [{top, time}]}
    let glide = null
    const isFinger = event => event.isTrusted && event.pointerType === "touch"
    const end = event => {
      if (!isFinger(event)) return
      fingers.delete(event.pointerId)
      if (!scroll || fingers.size > 0) return
      if (event.type === "pointerup") glideOn(scroll, event.timeStamp)
      scroll = null
      document.removeEventListener("contextmenu", this.contextMenuCanceler, true)
    }
    // A flick goes on gliding after the fingers have lifted. Fingers that slowed down or rested before lifting stop where they are.
    const glideOn = ({element, moves}, time) => {
      const recent = moves.filter(move => time - move.time < RELEASE_MS)
      if (recent.length < 2 || time - recent.at(-1).time > REST_MS) return
      let speed = (recent.at(-1).top - recent[0].top) / Math.max(recent.at(-1).time - recent[0].time, 1)
      if (Math.abs(speed) < GLIDE_START) return
      let last = performance.now()
      const step = now => {
        speed *= Math.pow(GLIDE_DECAY, (now - last) / 16)
        element.scrollBy({top: speed * (now - last), behavior: "instant"})
        last = now
        if (Math.abs(speed) > GLIDE_STOP) glide = requestAnimationFrame(step)
      }
      glide = requestAnimationFrame(step)
    }
    document.addEventListener(
      "pointerdown",
      event => {
        if (!isFinger(event)) return
        cancelAnimationFrame(glide)
        if (event.isPrimary) fingers.clear() // (the first finger of a new touch)
        fingers.set(event.pointerId, event.clientY)
        if (scroll || fingers.size < 2 || !this.gesturesEnabled()) return
        const element = this.findScrollable(event.target)
        if (!element) return
        scroll = {element, top: element.scrollTop, moves: []}
        document.addEventListener("contextmenu", this.contextMenuCanceler, true)
      },
      true,
    )
    document.addEventListener(
      "pointermove",
      event => {
        if (!isFinger(event) || !fingers.has(event.pointerId)) return
        const dy = fingers.get(event.pointerId) - event.clientY
        fingers.set(event.pointerId, event.clientY)
        if (!scroll || dy === 0) return
        // (The position is kept with its fractions: the element's own is rounded, and slow moves would get lost)
        const {element} = scroll
        scroll.top = Math.min(Math.max(scroll.top + dy / fingers.size, 0), element.scrollHeight - element.clientHeight)
        scroll.moves = scroll.moves.filter(move => event.timeStamp - move.time < RELEASE_MS)
        scroll.moves.push({top: scroll.top, time: event.timeStamp})
        element.scrollTo({top: scroll.top, behavior: "instant"})
      },
      true,
    )
    document.addEventListener("pointerup", end, true)
    document.addEventListener("pointercancel", end, true)
  }

  findScrollable(element) {
    for (; element?.closest(this.selector); element = element.parentElement) {
      if (element.scrollHeight > element.clientHeight && /auto|scroll/.test(getComputedStyle(element).overflowY)) return element
    }
    return null
  }
}

export default AppTouchPointerEventsManager
