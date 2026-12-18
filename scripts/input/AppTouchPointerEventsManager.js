import TouchPointerEventsManager from "/scripts/input/TouchPointerEventsManager.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"

const GLIDE_MIN = 0.05 // px/ms below which a glide stops
const GLIDE_DECAY = 0.95 // of the speed every 16ms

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
    let scroll = null // {element, top, y, time, speed}
    let glide = null
    const fingersY = touches => [...touches].reduce((sum, touch) => sum + touch.clientY, 0) / touches.length
    // Whenever a finger lands or lifts, the scroll goes on from where the fingers are now
    const restart = event => {
      if (event.type === "touchstart") cancelAnimationFrame(glide)
      // A flick goes on gliding after the fingers have lifted, like the browser's own scrolling
      if (scroll && event.touches.length < 2 && Math.abs(scroll.speed) > GLIDE_MIN && Date.now() - scroll.time < 100) {
        const {element} = scroll
        let speed = scroll.speed
        let last = performance.now()
        const step = now => {
          speed *= Math.pow(GLIDE_DECAY, (now - last) / 16)
          element.scrollBy({top: speed * (now - last), behavior: "instant"})
          last = now
          if (Math.abs(speed) > GLIDE_MIN) glide = requestAnimationFrame(step)
        }
        glide = requestAnimationFrame(step)
      }
      scroll = null
      if (event.touches.length < 2) {
        document.removeEventListener("contextmenu", this.contextMenuCanceler, true)
        return
      }
      const element = this.findFirstScrollableParent(event.touches[0].target)
      if (element) scroll = {element, top: element.scrollTop, y: fingersY(event.touches), time: Date.now(), speed: 0}
    }
    const options = {capture: true, passive: true}
    for (const type of ["touchstart", "touchend", "touchcancel"]) document.addEventListener(type, restart, options)
    document.addEventListener(
      "touchmove",
      event => {
        if (!scroll || event.touches.length < 2 || !this.gesturesEnabled()) return
        document.addEventListener("contextmenu", this.contextMenuCanceler, true)
        const {element} = scroll
        const y = fingersY(event.touches)
        if (y === scroll.y) return
        // (The position is kept with its fractions, and if the browser is still scrolling by itself it is left to it)
        if (Math.abs(element.scrollTop - scroll.top) > 1) {
          scroll.top = element.scrollTop
          scroll.speed = 0
        } else {
          scroll.top = Math.min(Math.max(scroll.top + scroll.y - y, 0), element.scrollHeight - element.clientHeight)
          // px/ms, smoothed over the last moves
          const elapsed = Math.max(Date.now() - scroll.time, 1)
          scroll.speed = 0.7 * ((scroll.y - y) / elapsed) + 0.3 * scroll.speed
        }
        scroll.y = y
        scroll.time = Date.now()
        element.scrollTo({top: scroll.top, behavior: "instant"})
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
