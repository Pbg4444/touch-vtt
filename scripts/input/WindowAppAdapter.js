import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"
import {wrapMethod} from "/scripts/foundry/LibWrapper.js"
import Vectors from "/scripts/input/Vectors.js"
import AppTouchPointerEventsManager from "/scripts/input/AppTouchPointerEventsManager.js"
import {getSetting, DISABLE_DRAGDROP, TWO_FINGER_SCROLL} from "/scripts/settings/TouchSettings.js"

// Touches in windows are the module's (scrolling them is in AppTouchPointerEventsManager). Only while the module is on (the
// stylesheet is there either way): the items of the sidebar directories get a handle to drag them by
const appStyle = `
/* Also on what is inside, or Chromium still scrolls the lists of windows itself */
.app, .app *, .application, .application * {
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

    this.lastClickInfo = {target: null, time: 0, touch: false}
    this.touchManager = new AppTouchPointerEventsManager(".app, .application", {
      dragDrop,
      twoFingers: getSetting(TWO_FINGER_SCROLL),
    })

    this.lastPointerDownCoords = null

    // A finger that moves a little on the combat tracker is a click, not a drag of its sortable list (pf2e)
    const cancelMoveEvent = evt => {
      const evtCoords = {
        x: evt.clientX || evt.touches?.[0]?.clientX,
        y: evt.clientY || evt.touches?.[0]?.clientY,
      }
      if (Vectors.distance(evtCoords, this.lastPointerDownCoords) < 10) {
        evt.preventDefault()
        evt.stopPropagation()
        evt.stopImmediatePropagation()
        return false
      }
    }
    document.addEventListener(
      "pointerdown",
      evt => {
        if (evt.target.closest(".app, .application")) {
          this.lastPointerDownCoords = {x: evt.clientX, y: evt.clientY}
          Array("pointermove", "touchmove", "mousemove").forEach(e => {
            document.getElementById("combat-tracker")?.addEventListener(e, cancelMoveEvent, true)
          })
        }
      },
      true,
    )
    document.addEventListener(
      "pointerup",
      evt => {
        if (evt.target.closest(".app, .application")) {
          this.lastPointerDownCoords = null
          Array("pointermove", "touchmove", "mousemove").forEach(e => {
            document.getElementById("combat-tracker")?.removeEventListener(e, cancelMoveEvent, true)
          })
        }
      },
      true,
    )
    // The browser's double clicks on windows are unreliable with touch (a tap on a header can be one): after a touch click they are
    // replaced by our own (see manageTouchDblClick)
    document.body.addEventListener(
      "dblclick",
      evt => {
        const isInApp = !!evt.target.closest(".app, .application")
        if (evt.isTrusted && isInApp && this.lastClickInfo.touch) {
          evt.preventDefault()
          evt.stopImmediatePropagation()
          evt.stopPropagation()
          return false
        }
      },
      true,
    )

    document.body.addEventListener("click", evt => {
      if (evt.target.closest(".app, .application")) this.manageTouchDblClick(evt)
    })

    // The polyfill's dataTransfer has no items
    const DragDropPath = "foundry.applications.ux.DragDrop.implementation"
    wrapMethod(
      `${DragDropPath}.prototype._handleDragStart`,
      function (originalMethod, event) {
        if (event.dataTransfer.items) {
          return originalMethod.call(this, event)
        } else {
          this.callback(event, "dragstart")
          if (Object.keys(event.dataTransfer._data).length) event.stopPropagation()
        }
      },
      "MIXED",
    )
  }

  manageTouchDblClick(clickEvent) {
    const isTouch = ["touch", "pen"].includes(clickEvent.pointerType)
    if (isTouch && Date.now() - this.lastClickInfo.time < 500 && clickEvent.target === this.lastClickInfo.target) {
      dispatchModifiedEvent(clickEvent, "dblclick")
      this.lastClickInfo = {target: null, time: 0, touch: isTouch}
    }
    this.lastClickInfo = {
      target: clickEvent.target,
      time: Date.now(),
      touch: isTouch,
    }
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
