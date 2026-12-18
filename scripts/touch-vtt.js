import {wrapMethod} from "/scripts/foundry/LibWrapper.js"

import CanvasTouchPointerEventsManager from "/scripts/input/CanvasTouchPointerEventsManager.js"
import WindowAppAdapter from "/scripts/input/WindowAppAdapter.js"
import PlacedTemplateHud from "/scripts/templates/PlacedTemplateHud.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"

import "/styles/touch-vtt.css"
import {installSmallScreenWarningFilter} from "/scripts/interface/ScreenWarning.js"
import {
  registerTouchSettings,
  getSetting,
  CORE_FUNCTIONALITY,
  REMOVE_HOVER_EFFECTS,
  CANVAS_LONG_PRESS_TIMEOUT,
  CANVAS_PING,
  DOUBLE_TAP_DISTANCE,
  CANVAS_RIGHT_CLICK,
  CANVAS_RIGHT_CLICK_TIMEOUT,
  DISABLE_DBLCLICK,
  DISABLE_DRAGDROP,
} from "/scripts/settings/TouchSettings.js"
import {templateLayer} from "/scripts/templates/Templates.js"
import {MeasuredTemplateManager} from "/scripts/templates/MeasuredTemplateManagement.js"
import {callbackForSnapToGrid, installSnapSuppression, installSnapToGrid} from "/scripts/canvas/SnapToGridTool.js"
import {installWaypointButton, installWaypointPress} from "/scripts/canvas/Waypoints.js"
import {callbackForEasyTarget} from "/scripts/canvas/EasyTarget.js"
import {initDirectionalArrows} from "/scripts/canvas/DirectionalArrows.js"
import {installHoverRemoval} from "/scripts/interface/RemoveHover.js"
import {installUiProximityFocus} from "/scripts/interface/UiProximityFocus.js"
import {installControlTaps} from "/scripts/interface/ControlTaps.js"
import {installDrawingToolsControls} from "/scripts/drawings/DrawingTools.js"
import DrawingHud from "/scripts/drawings/DrawingHud.js"
import {installControlPlaceable} from "/scripts/placeables/Placeables.js"
import "/scripts/interface/UtilityControls.js"

// Firefox has no TouchEvent on a device without a touch screen, and the module checks `instanceof TouchEvent`
if (!window.TouchEvent) {
  window.TouchEvent = function () {}
  window.TouchEvent.prototype = {}
}

// Runs action after delay ms (0: right away, a moment later), unless the behavior is off
function startCanvasTimer(enabled, delay, action) {
  if (!enabled) return null
  return setTimeout(action, delay)
}

let canvasRightClickTimeout = null
let canvasLongPressTimeout = null
let canvasTouchPointerEventsManager = null
const measuredTemplateManager = new MeasuredTemplateManager()
let windowAppAdapter = null
// The mouse interaction manager of the touch drag that is running, if any
const touchDragOwner = () => canvasTouchPointerEventsManager?._touchDragOwner
let _usingTouch = false

// Registered at module load, before PIXI's own window listeners, so that it never sees what these stop
Array("pointermove", "pointerup", "pointercancel").forEach(type => {
  window.addEventListener(type, evt => canvasTouchPointerEventsManager?.swallowIgnoredPointerEvent(evt), {capture: true})
})
Array("pointerdown", "pointerup", "pointermove", "pointercancel", "touchstart", "touchmove", "touchend").forEach(type => {
  window.addEventListener(type, evt => measuredTemplateManager.handleEarlyEvent(evt), {capture: true})
})
// (The browser clicks after a tap even if its pointerup was stopped: the clicks of a locked UI tap are blocked too)
Array("pointerover", "pointerenter").forEach(type => {
  window.addEventListener(type, evt => canvasTouchPointerEventsManager?.blockLockedHover(evt), {capture: true})
})
Array("click", "dblclick", "mousedown", "mouseup", "mouseover", "mouseenter", "mousemove", "auxclick", "contextmenu").forEach(type => {
  window.addEventListener(type, evt => canvasTouchPointerEventsManager?.blockLockedClick(evt), {capture: true})
})

// Foundry's own values, put back when the mouse is used again
const mouseInteractionManager = foundry.canvas.interaction.MouseInteractionManager
const DEFAULT_DOUBLE_CLICK_DISTANCE = mouseInteractionManager.DOUBLE_CLICK_DISTANCE_PX
const DEFAULT_LONG_PRESS_DURATION = mouseInteractionManager.LONG_PRESS_DURATION_MS

function setUsingTouch(usingTouch) {
  _usingTouch = usingTouch
  // A finger is much less precise than a mouse: the second tap of a double tap may land further from the first one
  mouseInteractionManager.DOUBLE_CLICK_DISTANCE_PX = usingTouch ? getSetting(DOUBLE_TAP_DISTANCE) : DEFAULT_DOUBLE_CLICK_DISTANCE
  // With touch the long press is ours (see the right click and ping timers below)
  mouseInteractionManager.LONG_PRESS_DURATION_MS = usingTouch ? 99999999 : DEFAULT_LONG_PRESS_DURATION
  document.body.classList.toggle("touchvtt-using-touch", usingTouch)
  if (usingTouch && getSetting(REMOVE_HOVER_EFFECTS)) installHoverRemoval()
}

console.log(`${MODULE_DISPLAY_NAME} booting ...`)

Hooks.on("getSceneControlButtons", controls => {
  if (getSetting(CORE_FUNCTIONALITY)) {
    installDrawingToolsControls(controls)
    installSnapToGrid(controls)
    installWaypointButton(controls, touchDragOwner)
  }
})

let drawingHud = null

Hooks.once("init", () => {
  registerTouchSettings()

  if (getSetting(CORE_FUNCTIONALITY)) {
    installSmallScreenWarningFilter()
    installControlTaps()
    installUiProximityFocus() // (before the touch manager of the canvas, which swallows the touches that land on it)

    installControlPlaceable()
    drawingHud = new DrawingHud()
    drawingHud.installWrappers()

    if (!getSetting(DISABLE_DRAGDROP)) {
      ;["renderDocumentDirectory", "renderCompendiumDirectory", "changeSidebarTab"].forEach(hook => {
        Hooks.on(hook, function (directory) {
          windowAppAdapter.fixDirectoryScrolling(directory, _usingTouch)
        })
      })
    }

    initDirectionalArrows()
    installWaypointPress(touchDragOwner)
    installSnapSuppression()
    measuredTemplateManager.initMeasuredTemplateManagement()

    // This wrap gives us control over every MouseInteractionManager
    const mouseInteractionManagerPath = "foundry.canvas.interaction.MouseInteractionManager"
    wrapMethod(
      `${mouseInteractionManagerPath}.prototype.callback`,
      function (originalMethod, event, ...args) {
        if (event === "clearTimeouts") {
          clearTimeout(canvasRightClickTimeout)
          clearTimeout(canvasLongPressTimeout)
          return
        }

        if (!args[0]) return originalMethod.call(this, event, ...args)
        const touch = args[0].pointerType === "touch" || !!args[0].nativeEvent?.touchvttTrusted

        // A long press sends a right click (see below): dragging on after it would pan the canvas with one finger
        if (event === "dragRightStart" && this === canvas.mouseInteractionManager && touch) return false

        // The touch manager has to know when a touch drag (token, selection box, ...) starts and ends
        if (canvasTouchPointerEventsManager) {
          if (event === "dragLeftStart" && touch) {
            canvasTouchPointerEventsManager.setTouchDragActive(true, this)
          } else if (event === "dragLeftDrop" || event === "dragLeftCancel") {
            canvasTouchPointerEventsManager.setTouchDragActive(false, this)
          }
        }

        if (touch || args[0].pointerType === "pen") {
          if (touch) {
            if (event === "dragLeftMove") {
              // Only the finger that started the drag moves it (another one would mess up the ruler's waypoints, for one)
              args[0].interactionData.pointerId ??= args[0].pointerId
              if (args[0].pointerId !== args[0].interactionData.pointerId) {
                return
              }
            }

            if (event === "clickLeft2" && getSetting(DISABLE_DBLCLICK)) {
              return
            }

            // A long press sends a right click, and a longer one a long press (a ping)
            if (event === "clickLeft") {
              clearTimeout(canvasRightClickTimeout)
              clearTimeout(canvasLongPressTimeout)
              canvasRightClickTimeout = startCanvasTimer(getSetting(CANVAS_RIGHT_CLICK), getSetting(CANVAS_RIGHT_CLICK_TIMEOUT), () => {
                if (canvasTouchPointerEventsManager.touchIds.length < 2) {
                  dispatchModifiedEvent(args[0], "pointerdown", {
                    button: 2,
                    buttons: 2,
                  })
                }
              })
              canvasLongPressTimeout = startCanvasTimer(getSetting(CANVAS_PING), getSetting(CANVAS_LONG_PRESS_TIMEOUT), () => {
                if (canvasTouchPointerEventsManager.touchIds.length < 2) {
                  canvas.currentMouseManager = this
                  this.callbacks["longPress"](args[0], args[0].interactionData.origin)
                }
              })
            } else if (event !== "clickRight") {
              clearTimeout(canvasRightClickTimeout)
              clearTimeout(canvasLongPressTimeout)
            }

            callbackForSnapToGrid(event, args)
          }

          callbackForEasyTarget(event, args)

          // A touch/pen longPress comes without its origin
          if (event === "longPress" && !args[1]) {
            args[1] = args[0].interactionData.origin
          }

          // The v13 ruler throws on a dragLeftCancel without contexts
          if (event === "dragLeftCancel" && !args[0].interactionData?.contexts) {
            foundry.utils.setProperty(args[0], "interactionData.contexts", {})
          }
        }

        return originalMethod.call(this, event, ...args)
      },
      "MIXED",
    )

    // "Remove hover effects": a tap's pointerenter shows a button's tooltip, which then stays until something else is tapped. Tooltips
    // that something asks for with options are left alone.
    wrapMethod(
      "foundry.helpers.interaction.TooltipManager.prototype.activate",
      function (originalMethod, element, options, ...rest) {
        const requested = options && Object.keys(options).length > 0
        if (!requested && getSetting(REMOVE_HOVER_EFFECTS) && _usingTouch) return
        return originalMethod.call(this, element, options, ...rest)
      },
      "MIXED",
    )

    windowAppAdapter = new WindowAppAdapter()
  } else {
    console.info(`${MODULE_DISPLAY_NAME} is active, but core functionality has been disabled in the settings.`)
  }
})

Hooks.on("canvasReady", function () {
  if (getSetting(CORE_FUNCTIONALITY)) {
    // Buttons for placing pre-made templates (from a chat card, MidiQOL...)
    templateLayer().preview.on("childAdded", measuredTemplateManager.onTemplatePreviewCreated.bind(measuredTemplateManager))
    templateLayer().preview.on("childRemoved", measuredTemplateManager.onTemplatePreviewRemoved.bind(measuredTemplateManager))
  }
})

Hooks.on("ready", function () {
  if (getSetting(CORE_FUNCTIONALITY)) {
    const canvasElem = document.querySelector("canvas#board") // (none if the canvas is disabled)
    if (canvasElem) {
      // Tracks the touches on the canvas and does pan/zoom
      canvasTouchPointerEventsManager = new CanvasTouchPointerEventsManager(canvasElem)
      measuredTemplateManager.initMeasuredTemplateHud(canvasTouchPointerEventsManager)
      new PlacedTemplateHud({templateManager: measuredTemplateManager}).init()
      drawingHud.init()
      console.info(`${MODULE_DISPLAY_NAME} started successfully.`)
    } else {
      console.warn(`Failed to find canvas element. ${MODULE_DISPLAY_NAME} will not be available.`)
    }

    ;["pointerdown", "pointerup"].forEach(e => {
      document.body.addEventListener(
        e,
        evt => {
          if (evt.isTrusted && evt.pointerType === "mouse") {
            setUsingTouch(false)
          } else if (["touch", "pen"].includes(evt.pointerType) || evt.touchvttTrusted) {
            setUsingTouch(true)
          }
        },
        true,
      )
    })
  }
})
