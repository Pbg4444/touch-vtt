import Touch from "/scripts/input/Touch.js"
import {debugLog} from "/scripts/interface/DebugOverlay.js"

const LISTENER_OPTIONS = {capture: true, passive: false}

/**
 * Keeps track of the fingers (and pens) on an element, or on the elements that match a selector. Subclasses react to the changes.
 */
class TouchPointerEventsManager {
  constructor(element) {
    this.touches = {}
    this._gesturesEnabled = true
    const touchHandler = this.handleTouch.bind(this)
    for (const eventType of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) {
      if (element instanceof HTMLElement) {
        element.addEventListener(eventType, touchHandler, LISTENER_OPTIONS)
      } else {
        document.addEventListener(
          eventType,
          event => {
            if (event.target.closest?.(element)) touchHandler(event)
          },
          LISTENER_OPTIONS,
        )
      }
    }
  }

  handleTouch(event) {
    if (!this.isTouchPointerEvent(event) || !this.shouldHandleEvent(event)) return
    const preLength = this.touchIds.length
    switch (event.type) {
      case "pointerdown":
        this.handleTouchStart(event)
        break
      case "pointermove":
        this.handleTouchMove(event)
        break
      case "pointerup":
        this.handleTouchEnd(event)
        break
      case "pointercancel":
        this.handleEndAll(event)
        break
    }
    if (preLength !== this.touchIds.length) {
      debugLog("touches changed: " + preLength + " -> " + this.touchIds.length + " [" + this.touchIds + "]")
    }
  }

  onStartMultiTouch(event) {}

  onTouchAdded(event) {}

  onTouchRemoved(event) {}

  handleTouchStart(event) {
    const prevTouches = this.touchIds.length
    this.updateActiveTouch(event)
    if (prevTouches <= 1 && this.touchIds.length > 1) {
      this.onStartMultiTouch(event)
    }
  }

  handleTouchEnd(event) {
    this.cleanUpTouch(event)
  }

  handleEndAll(event) {
    this.cleanUpAll(event)
  }

  handleTouchMove(event) {
    this.updateActiveTouch(event)
  }

  updateActiveTouch(event) {
    const id = event.pointerId
    if (this.touches[id] != null) {
      this.touches[id].update(event)
    } else if (event.type === "pointerdown" && event.buttons === 1 && event.pointerType !== "pen") {
      this.touches[id] = new Touch(event)
      this.onTouchAdded(event)
    }
  }

  cleanUpAll(event) {
    this.touches = {}
    this.onTouchRemoved(event)
  }

  cleanUpTouch(event) {
    delete this.touches[event.pointerId]
    this.onTouchRemoved(event)
  }

  // Only the events of real fingers and pens, and our own copies of them (not the ones we make for Foundry's sake)
  shouldHandleEvent(event) {
    return event.isTrusted || event.touchvttTrusted
  }

  isTouchPointerEvent(event) {
    return event instanceof PointerEvent && ["touch", "pen"].includes(event.pointerType)
  }

  // Object.keys() sorts integer-like keys numerically, so sort by landing order ourselves: touchIds[0] is the first finger down
  get touchIds() {
    return Object.keys(this.touches).sort((a, b) => this.touches[a].order - this.touches[b].order)
  }

  disableGestures() {
    this._gesturesEnabled = false
  }

  enableGestures() {
    this._gesturesEnabled = true
  }

  gesturesEnabled() {
    return this._gesturesEnabled
  }
}

export default TouchPointerEventsManager
