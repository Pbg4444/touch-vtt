import {MODULE_DISPLAY_NAME} from "/scripts/ModuleConstants.js"

import {wrapMethod} from "/scripts/foundry/LibWrapper.js"

import CanvasTouchPointerEventsManager from "/scripts/input/CanvasTouchPointerEventsManager.js"
import WindowAppAdapter from "/scripts/input/WindowAppAdapter.js"
import {initDebugOverlay, showDebugOverlay} from "/scripts/interface/DebugOverlay.js"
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
import {callbackForEasyTarget} from "/scripts/canvas/EasyTarget.js"
import {initDirectionalArrows} from "/scripts/canvas/DirectionalArrows.js"
import {installHoverRemoval} from "/scripts/interface/RemoveHover.js"
import {installUiProximityFocus} from "/scripts/interface/UiProximityFocus.js"
import {installDrawingToolsControls} from "/scripts/drawings/DrawingTools.js"
import DrawingHud from "/scripts/drawings/DrawingHud.js"
import {installUtilityControls} from "/scripts/interface/UtilityControls.js"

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
let _usingTouch = false

// Registered at module load, before Foundry's PIXI event system adds its own window-level listeners, so that the
// moves and release of an extra finger that must not affect a running drag can be stopped before PIXI sees them.
initDebugOverlay()
Array("pointermove", "pointerup", "pointercancel").forEach(type => {
  window.addEventListener(type, evt => canvasTouchPointerEventsManager?.swallowIgnoredPointerEvent(evt), {capture: true})
})
// Replaces what a touch does while a pre-made template is being placed (before PIXI's own window listeners can act on it)
Array("pointerdown", "pointerup", "pointermove", "pointercancel", "touchstart", "touchmove", "touchend").forEach(type => {
  window.addEventListener(type, evt => measuredTemplateManager.handleEarlyEvent(evt), {capture: true})
})
// The browser fires a click after a tap even if the pointerup was stopped, so the clicks of a locked UI tap are blocked here too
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
  }
})

Hooks.on("renderSceneControls", () => {
  if (getSetting(CORE_FUNCTIONALITY)) installUtilityControls()
})

let drawingHud = null

Hooks.once("init", () => {
  registerTouchSettings()

  if (getSetting(CORE_FUNCTIONALITY)) {
    installSmallScreenWarningFilter()
    installUiProximityFocus() // (before the touch manager of the canvas, which swallows the touches that land on it)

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

        // A long press on the canvas sends a right click (see below). Dragging on after it would be a right-drag, which pans the
        // canvas with one finger: panning takes two (or three), so a touch can't start it
        if (
          event === "dragRightStart" &&
          this === canvas.mouseInteractionManager &&
          (args[0].pointerType === "touch" || args[0].nativeEvent?.touchvttTrusted)
        ) {
          return false
        }

        // Let the touch manager know when a touch-driven drag (token, selection box, ...) starts and ends
        if (canvasTouchPointerEventsManager) {
          if (event === "dragLeftStart" && (args[0].pointerType === "touch" || args[0].nativeEvent?.touchvttTrusted)) {
            canvasTouchPointerEventsManager.setTouchDragActive(true, this)
          } else if (event === "dragLeftDrop" || event === "dragLeftCancel") {
            canvasTouchPointerEventsManager.setTouchDragActive(false, this)
          }
        }

        if (["touch", "pen"].includes(args[0].pointerType) || args[0].nativeEvent?.touchvttTrusted) {
          if (args[0].pointerType === "touch" || args[0].nativeEvent.touchvttTrusted) {
            if (event === "dragLeftMove") {
              // Prevent movement when using a different pointer id than the initiating one
              // Avoids issues with the ruler waypoints (and probably others too)
              args[0].interactionData.pointerId ??= args[0].pointerId
              if (args[0].pointerId !== args[0].interactionData.pointerId) {
                return
              }
            }

            if (event === "clickLeft2" && getSetting(DISABLE_DBLCLICK)) {
              return
            }

            // The right-click timeout is to send a right click on long press (doesn't happen by default on the canvas)
            // The long press timeout is to send a long press event, mostly used for pinging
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

          // For some reason we receive an empty origin for a touch/pen longPress, but we can get it from the event itself
          if (event === "longPress" && !args[1]) {
            args[1] = args[0].interactionData.origin
          }

          // Fix for v13 ruler throwing an error on dragLeftCancel when contexts is not there
          if (event === "dragLeftCancel" && !args[0].interactionData?.contexts) {
            foundry.utils.setProperty(args[0], "interactionData.contexts", {})
          }
        }

        return originalMethod.call(this, event, ...args)
      },
      "MIXED",
    )

    // A tap on a button makes Foundry show its tooltip (the pointerenter that a tap causes starts TooltipManager#activate, called with just
    // the element), and it stays until something else is tapped: that is a hover effect that no stylesheet has anything to do with. With
    // "Remove hover effects" on, there are no tooltips while a finger is used. A tooltip that something asks for (with text, html or other
    // options) is left alone.
    wrapMethod(
      "foundry.helpers.interaction.TooltipManager.prototype.activate",
      function (originalMethod, element, options, ...rest) {
        const requested = options && Object.keys(options).length > 0
        if (!requested && getSetting(REMOVE_HOVER_EFFECTS) && _usingTouch) return
        return originalMethod.call(this, element, options, ...rest)
      },
      "MIXED",
    )

    // Adapter for various touch events in windows
    windowAppAdapter = new WindowAppAdapter()
  } else {
    console.info(`${MODULE_DISPLAY_NAME} is active, but core functionality has been disabled in the settings.`)
  }
})

Hooks.on("canvasReady", function () {
  if (getSetting(CORE_FUNCTIONALITY)) {
    // This (together with the hud init in the ready hook) gives the user a touch-friendly UI for pre-made templates (like from an automatic "Place Measured Template" chat button, or MidiQOL)
    // In v14 templates are regions, and the previews are those of the Region layer
    templateLayer().preview.on("childAdded", measuredTemplateManager.onTemplatePreviewCreated.bind(measuredTemplateManager))
    templateLayer().preview.on("childRemoved", measuredTemplateManager.onTemplatePreviewRemoved.bind(measuredTemplateManager))
  }
})

Hooks.on("ready", function () {
  if (getSetting(CORE_FUNCTIONALITY)) {
    try {
      const canvasElem = document.querySelector("canvas#board") // (none if the canvas is disabled)
      if (canvasElem) {
        // This sets up the main listener on the canvas
        // It keeps track of touches and handles pan/zoom gestures
        canvasTouchPointerEventsManager = new CanvasTouchPointerEventsManager(canvasElem)

        // The measured template hud mentioned in the canvasReady hook
        measuredTemplateManager.initMeasuredTemplateHud(canvasTouchPointerEventsManager)

        new PlacedTemplateHud({templateManager: measuredTemplateManager}).init()
        drawingHud.init()

        console.info(`${MODULE_DISPLAY_NAME} started successfully.`)
        showDebugOverlay()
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
    } catch (e) {
      console.error(`Failed to initialize ${MODULE_DISPLAY_NAME}: `, e)
    }
  }
})
