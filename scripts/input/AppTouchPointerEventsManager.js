import TouchPointerEventsManager from "/scripts/input/TouchPointerEventsManager.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"

const SLOP = 8 // px a finger moves before it scrolls instead of tapping
const GLIDE_START = 0.5 // px/ms the finger must still move at when lifted for the scroll to glide on (as in Firefox)
const GLIDE_STOP = 0.05 // px/ms
const GLIDE_DECAY = 0.95 // of the speed every 16ms
const RELEASE_MS = 100 // the moves the release speed is measured over
const REST_MS = 50 // a finger that did not move for this long before lifting was resting

class AppTouchPointerEventsManager extends TouchPointerEventsManager {
  constructor(selector, {dragDrop}) {
    super(selector)
    this.selector = selector
    this.dragDrop = dragDrop
    this.installScroll()
  }

  contextMenuCanceler(e) {
    e.preventDefault()
    e.stopPropagation()
  }

  onStartMultiTouch(event) {
    dispatchModifiedEvent(event, "pointerup")
  }

  // A finger drags the window's content to scroll it. The browser does not: Firefox does not pan windows by touch at all, and
  // touch-action: none keeps Chromium from it (see WindowAppAdapter). Sliders are dragged instead, and when touch drag and drop is on,
  // draggable things and the handles of directory items.
  installScroll() {
    let scroll = null // {id, x, y, started, axes: [{element, vertical, pos}], moves: [{positions, time}]}
    let glide = null
    const isFinger = event => event.isTrusted && event.pointerType === "touch"
    const max = ({element, vertical}) =>
      vertical ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth
    const scrollTo = ({element, vertical}, pos) => element.scrollTo({[vertical ? "top" : "left"]: pos, behavior: "instant"})
    const blockClick = event => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    // A flick goes on gliding after the finger has lifted. A finger that slowed down or rested before lifting stops where it is.
    const glideOn = ({axes, moves}, time) => {
      const recent = moves.filter(move => time - move.time < RELEASE_MS)
      if (recent.length < 2 || time - recent.at(-1).time > REST_MS) return
      const first = recent[0]
      const last = recent.at(-1)
      const speeds = axes.map((axis, i) => (last.positions[i] - first.positions[i]) / Math.max(last.time - first.time, 1))
      if (speeds.every(speed => Math.abs(speed) < GLIDE_START)) return
      let then = performance.now()
      const step = now => {
        axes.forEach((axis, i) => {
          speeds[i] *= Math.pow(GLIDE_DECAY, (now - then) / 16)
          axis.pos = Math.min(Math.max(axis.pos + speeds[i] * (now - then), 0), max(axis))
          scrollTo(axis, axis.pos)
        })
        then = now
        if (speeds.some(speed => Math.abs(speed) > GLIDE_STOP)) glide = requestAnimationFrame(step)
      }
      glide = requestAnimationFrame(step)
    }

    const end = event => {
      if (event.pointerId !== scroll?.id) return
      if (scroll.started) {
        if (event.type === "pointerup") glideOn(scroll, event.timeStamp)
        // The lift ends a scroll, it does not click what is under the finger (Chromium would; Firefox does not, so this lasts until
        // the next finger lands, not to block its tap)
        window.addEventListener("click", blockClick, {capture: true, once: true})
        document.removeEventListener("contextmenu", this.contextMenuCanceler, true)
      }
      scroll = null
    }

    document.addEventListener(
      "pointerdown",
      event => {
        if (!isFinger(event) || !event.isPrimary) return
        window.removeEventListener("click", blockClick, {capture: true})
        cancelAnimationFrame(glide)
        scroll = null
        if (event.target.closest?.(this.dragDrop ? '[draggable="true"], .handlebar, input[type="range"]' : 'input[type="range"]')) return
        const axes = [true, false]
          .map(vertical => ({element: this.findScrollable(event.target, vertical), vertical}))
          .filter(axis => axis.element)
          .map(axis => ({...axis, pos: axis.vertical ? axis.element.scrollTop : axis.element.scrollLeft}))
        if (axes.length) scroll = {id: event.pointerId, x: event.clientX, y: event.clientY, started: false, axes, moves: []}
      },
      true,
    )
    document.addEventListener(
      "pointermove",
      event => {
        if (event.pointerId !== scroll?.id || !isFinger(event)) return
        const dx = scroll.x - event.clientX
        const dy = scroll.y - event.clientY
        if (!scroll.started && Math.hypot(dx, dy) < SLOP) return
        scroll.x = event.clientX
        scroll.y = event.clientY
        if (!scroll.started) {
          scroll.started = true
          document.addEventListener("contextmenu", this.contextMenuCanceler, true)
          return
        }
        // (The positions are kept with their fractions: the element's own are rounded, and slow moves would get lost)
        for (const axis of scroll.axes) {
          axis.pos = Math.min(Math.max(axis.pos + (axis.vertical ? dy : dx), 0), max(axis))
          scrollTo(axis, axis.pos)
        }
        scroll.moves = scroll.moves.filter(move => event.timeStamp - move.time < RELEASE_MS)
        scroll.moves.push({positions: scroll.axes.map(axis => axis.pos), time: event.timeStamp})
      },
      true,
    )
    document.addEventListener("pointerup", end, true)
    document.addEventListener("pointercancel", end, true)
  }

  findScrollable(element, vertical) {
    for (; element?.closest(this.selector); element = element.parentElement) {
      const style = getComputedStyle(element)
      const overflows = vertical ? element.scrollHeight > element.clientHeight : element.scrollWidth > element.clientWidth
      if (overflows && /auto|scroll/.test(vertical ? style.overflowY : style.overflowX)) return element
    }
    return null
  }
}

export default AppTouchPointerEventsManager
