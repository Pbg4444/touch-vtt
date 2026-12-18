import TouchPointerEventsManager from "/scripts/input/TouchPointerEventsManager.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"

const SLOP = 8 // px a finger moves before it scrolls instead of tapping
const GLIDE_START = 0.5 // px/ms the fingers must still move at when lifted for the scroll to glide on (as in Firefox)
const GLIDE_STOP = 0.05 // px/ms
const GLIDE_DECAY = 0.95 // of the speed every 16ms
const RELEASE_MS = 100 // the moves the release speed is measured over
const REST_MS = 50 // fingers that did not move for this long before lifting were resting

const isFinger = event => event.isTrusted && event.pointerType === "touch"
const maxPos = ({element, vertical}) => (vertical ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth)
// (The positions are kept with their fractions: the element's own are rounded, and slow moves would get lost)
const moveBy = (axis, delta) => {
  axis.pos = Math.min(Math.max(axis.pos + delta, 0), maxPos(axis))
  axis.element.scrollTo({[axis.vertical ? "top" : "left"]: axis.pos, behavior: "instant"})
}
const recordMove = (scroll, time) => {
  scroll.moves = scroll.moves.filter(move => time - move.time < RELEASE_MS)
  scroll.moves.push({positions: scroll.axes.map(axis => axis.pos), time})
}

let glide = null
// A flick goes on gliding after the fingers have lifted. Fingers that slowed down or rested before lifting stop where they are.
function glideOn({axes, moves}, time) {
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
      moveBy(axis, speeds[i] * (now - then))
    })
    then = now
    if (speeds.some(speed => Math.abs(speed) > GLIDE_STOP)) glide = requestAnimationFrame(step)
  }
  glide = requestAnimationFrame(step)
}

// Windows are scrolled by the module, not the browser: Firefox does not pan them by touch at all, and touch-action: none keeps
// Chromium from it (see WindowAppAdapter)
class AppTouchPointerEventsManager extends TouchPointerEventsManager {
  constructor(selector, {dragDrop, twoFingers}) {
    super(selector)
    this.selector = selector
    this.dragDrop = dragDrop
    if (twoFingers) this.installTwoFingerScroll()
    else this.installOneFingerScroll()
  }

  contextMenuCanceler(e) {
    e.preventDefault()
    e.stopPropagation()
  }

  onStartMultiTouch(event) {
    dispatchModifiedEvent(event, "pointerup")
  }

  // A finger drags the window's content to scroll it, both ways. Sliders, and draggable things when touch drag and drop is on, are
  // dragged instead.
  installOneFingerScroll() {
    let scroll = null // {id, x, y, started, axes: [{element, vertical, pos}], moves: [{positions, time}]}
    const blockClick = event => {
      event.preventDefault()
      event.stopImmediatePropagation()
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
        if (event.target.closest?.(this.dragDrop ? '[draggable="true"], input[type="range"]' : 'input[type="range"]')) return
        const axes = [true, false].map(vertical => this.axis(event.target, vertical)).filter(Boolean)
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
        for (const axis of scroll.axes) moveBy(axis, axis.vertical ? dy : dx)
        recordMove(scroll, event.timeStamp)
      },
      true,
    )
    document.addEventListener("pointerup", end, true)
    document.addEventListener("pointercancel", end, true)
  }

  // Two fingers on a window scroll it up and down, and it goes on with the fingers that are left until the last one lifts. Each finger
  // moves the scroll by its share: nothing jumps when a finger lands or lifts.
  installTwoFingerScroll() {
    const fingers = new Map() // pointerId -> clientY, of every finger on the page (a finger can lift outside the window)
    let scroll = null // {axes: [{element, vertical, pos}], moves: [{positions, time}]}
    const end = event => {
      if (!isFinger(event)) return
      fingers.delete(event.pointerId)
      if (!scroll || fingers.size > 0) return
      if (event.type === "pointerup") glideOn(scroll, event.timeStamp)
      scroll = null
      document.removeEventListener("contextmenu", this.contextMenuCanceler, true)
    }
    document.addEventListener(
      "pointerdown",
      event => {
        if (!isFinger(event)) return
        cancelAnimationFrame(glide)
        if (event.isPrimary) fingers.clear() // (the first finger of a new touch)
        fingers.set(event.pointerId, event.clientY)
        if (scroll || fingers.size < 2) return
        const axis = this.axis(event.target, true)
        if (!axis) return
        scroll = {axes: [axis], moves: []}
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
        moveBy(scroll.axes[0], dy / fingers.size)
        recordMove(scroll, event.timeStamp)
      },
      true,
    )
    document.addEventListener("pointerup", end, true)
    document.addEventListener("pointercancel", end, true)
  }

  // The closest element around this one that scrolls that way, and where it is
  axis(element, vertical) {
    for (; element?.closest(this.selector); element = element.parentElement) {
      const style = getComputedStyle(element)
      const overflows = vertical ? element.scrollHeight > element.clientHeight : element.scrollWidth > element.clientWidth
      if (overflows && /auto|scroll/.test(vertical ? style.overflowY : style.overflowX)) {
        return {element, vertical, pos: vertical ? element.scrollTop : element.scrollLeft}
      }
    }
    return null
  }
}

export default AppTouchPointerEventsManager
