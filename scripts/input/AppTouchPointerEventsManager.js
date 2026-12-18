import TouchPointerEventsManager from "/scripts/input/TouchPointerEventsManager.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"

class AppTouchPointerEventsManager extends TouchPointerEventsManager {
  constructor(selector) {
    super(selector)
    this.selector = selector
    this.scroll = null
  }

  contextMenuCanceler(e) {
    e.preventDefault()
    e.stopPropagation()
  }

  onStartMultiTouch(event) {
    dispatchModifiedEvent(event, "pointerup")
  }

  // Two or more fingers scroll the window by as much as they move between two events: nothing jumps when the scroll starts, or when a
  // finger is added or lifted
  handleTouchMove(event) {
    const before = this.fingersY()
    this.updateActiveTouch(event)
    if (this.touchIds.length >= 2 && this.gesturesEnabled()) this.scrollBy(before - this.fingersY())
  }

  fingersY() {
    const ids = this.touchIds
    return ids.reduce((sum, id) => sum + this.touches[id].current.y, 0) / ids.length
  }

  scrollBy(dy) {
    document.addEventListener("contextmenu", this.contextMenuCanceler, true)
    if (!this.scroll) {
      const element = this.findFirstScrollableParent(this.touches[this.touchIds[0]].target)
      if (!element) return
      this.scroll = {element, top: element.scrollTop}
    }
    // (The position is kept with its fractions: the element's own is rounded, and small moves would get lost)
    const {element} = this.scroll
    this.scroll.top = Math.min(Math.max(this.scroll.top + dy, 0), element.scrollHeight - element.clientHeight)
    element.scrollTo({top: this.scroll.top, behavior: "instant"})
  }

  handleTouchEnd(event) {
    this.cleanUpTouch(event)
    this.endScroll()
  }

  handleEndAll(event) {
    this.cleanUpAll(event)
    this.endScroll()
  }

  endScroll() {
    if (this.touchIds.length >= 2) return
    this.scroll = null
    document.removeEventListener("contextmenu", this.contextMenuCanceler, true)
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
