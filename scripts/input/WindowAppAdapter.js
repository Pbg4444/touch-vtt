import AppTouchPointerEventsManager from "/scripts/input/AppTouchPointerEventsManager.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"
import {getSetting, DISABLE_DRAGDROP, DOUBLE_TAP_DISTANCE, DOUBLE_TAP_TIME} from "/scripts/settings/TouchSettings.js"

// Windows, and the parts of the interface that scroll like them: the docked sidebar and the chat shown while it is collapsed (they
// have no window frame, so no .application class)
const WINDOWS = ".app, .application, #sidebar, #chat-notifications"

// Touches in windows are the module's (scrolling them is in AppTouchPointerEventsManager). Only while the module is on (the
// stylesheet is there either way): the items of the sidebar directories get a handle to drag them by
const appStyle = `
/* Also on what is inside, or Chromium still scrolls the lists of windows itself */
:is(${WINDOWS}), :is(${WINDOWS}) * {
  touch-action: none;
}

.directory-item .handlebar {
  display: none;
  flex: 0 0 20px;
  align-self: center;
  font-size: 1.6em;
  z-index: 10;
}

.directory-item.document .handlebar {
  height: var(--sidebar-item-height);
  padding: 14px 0 0 4px;
}

.directory-item.folder .handlebar {
  line-height: 24px;
  margin: 0 4px 0 0;
}

.directory-item.compendium .handlebar {
  position: absolute;
  left: 6px;
}

body.touchvtt-using-touch .directory-item.compendium {
  flex-direction: row;
}

body.touchvtt-using-touch .directory-item.compendium .compendium-banner {
  pointer-events: none;
}

body.touchvtt-using-touch .directory-item .handlebar {
  display: flex;
}
`

class WindowAppAdapter {
  constructor() {
    const style = document.createElement("style")
    style.id = "touch-vtt-draggable_apps_styles"
    style.textContent = appStyle
    document.head.append(style)

    const dragDrop = !getSetting(DISABLE_DRAGDROP)
    if (dragDrop) import("/scripts/input/DragDropTouch.js") // (touch drag and drop polyfill)

    this.touchManager = new AppTouchPointerEventsManager(WINDOWS, {dragDrop})
    this.installDoubleTap()
  }

  // Two taps in a window are a double click when they are as close as the double tap distance allows (as on the canvas), not only
  // when the browser thinks so: its own double clicks after a tap are replaced
  installDoubleTap() {
    let lastTap = null // {x, y, time}
    let touched = false // (the last click in a window was a tap)
    const inWindow = evt => evt.target.closest(WINDOWS)
    document.body.addEventListener(
      "dblclick",
      evt => {
        if (!evt.isTrusted || !touched || !inWindow(evt)) return
        evt.preventDefault()
        evt.stopImmediatePropagation()
      },
      true,
    )
    document.body.addEventListener("click", evt => {
      if (!inWindow(evt)) return
      touched = ["touch", "pen"].includes(evt.pointerType)
      if (!touched) {
        lastTap = null
        return
      }
      const tap = {x: evt.clientX, y: evt.clientY, time: evt.timeStamp}
      const double =
        lastTap &&
        tap.time - lastTap.time < getSetting(DOUBLE_TAP_TIME) &&
        Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) <= getSetting(DOUBLE_TAP_DISTANCE)
      lastTap = double ? null : tap
      if (double) dispatchModifiedEvent(evt, "dblclick")
    })
  }

  // With touch, the items of a directory are dragged by a handle (so that the list can be scrolled)
  fixDirectoryScrolling(directory, usingTouch) {
    const directoryList = directory.element.querySelector(".directory-list")
    if (!directoryList) return
    if (!usingTouch) {
      directoryList.querySelectorAll(".directory-item .handlebar").forEach(element => element.remove())
      directoryList.querySelectorAll(`li[draggable="false"].directory-item`).forEach(element => (element.draggable = true))
      return
    }
    directoryList.querySelectorAll(`li[draggable="true"].directory-item`).forEach(element => {
      element.draggable = false
      const handlebar = document.createElement("i")
      handlebar.className = "handlebar fas fa-grip-vertical"
      handlebar.addEventListener("pointerdown", () => (element.draggable = true), true)
      handlebar.addEventListener(
        "pointerup",
        e => {
          if (["touch", "pen"].includes(e.pointerType)) element.draggable = false
        },
        true,
      )
      if (element.classList.contains("folder") || element.classList.contains("folder-like")) {
        element.getElementsByTagName("header")[0].prepend(handlebar)
      } else {
        element.prepend(handlebar)
      }
    })
  }
}

export default WindowAppAdapter
