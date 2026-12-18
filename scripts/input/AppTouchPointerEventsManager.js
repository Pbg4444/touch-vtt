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

  // Two or more fingers scroll a window by as much as they move. With touch events: when the first finger has moved before the second
  // lands, the browser has started its own scrolling with it, and sends no more pointer events for either finger.
  installScroll() {
    let scroll = null // {element, top, y, moves: [{top, time}]}
    let glide = null
    const fingersY = touches => [...touches].reduce((sum, touch) => sum + touch.clientY, 0) / touches.length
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
    // Whenever a finger lands or lifts, the scroll goes on from where the fingers are now
    const restart = event => {
      if (event.type === "touchstart") cancelAnimationFrame(glide)
      if (scroll && event.touches.length < 2) glideOn(scroll, event.timeStamp)
      scroll = null
      if (event.touches.length < 2) {
        document.removeEventListener("contextmenu", this.contextMenuCanceler, true)
        return
      }
      const element = this.findFirstScrollableParent(event.touches[0].target)
      if (!element || !this.gesturesEnabled()) return
      scroll = {element, top: element.scrollTop, y: fingersY(event.touches), moves: []}
      // Fingers held down would otherwise open a context menu (the browser's long press)
      document.addEventListener("contextmenu", this.contextMenuCanceler, true)
    }
    const options = {capture: true, passive: true}
    for (const type of ["touchstart", "touchend", "touchcancel"]) document.addEventListener(type, restart, options)
    document.addEventListener(
      "touchmove",
      event => {
        if (!scroll || event.touches.length < 2) return
        const {element} = scroll
        const y = fingersY(event.touches)
        if (y === scroll.y) return
        // (The position is kept with its fractions, and if the browser is still scrolling by itself it is left to it)
        if (Math.abs(element.scrollTop - scroll.top) > 1) {
          scroll.top = element.scrollTop
          scroll.moves = []
        } else {
          scroll.top = Math.min(Math.max(scroll.top + scroll.y - y, 0), element.scrollHeight - element.clientHeight)
          scroll.moves = scroll.moves.filter(move => event.timeStamp - move.time < RELEASE_MS)
          scroll.moves.push({top: scroll.top, time: event.timeStamp})
          element.scrollTo({top: scroll.top, behavior: "instant"})
        }
        scroll.y = y
      },
      options,
    )
  }

  findFirstScrollableParent(element) {
    let found = null
    while (!found && element?.closest(this.selector)) {
      if (element.scrollHeight > element.clientHeight + 50) {
        found = element
      }
      element = element.parentElement
    }
    return found
  }
}

export default AppTouchPointerEventsManager
