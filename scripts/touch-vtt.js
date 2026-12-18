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
import {MeasuredTemplateManager, installMeasurementTemplateEraser} from "/scripts/templates/MeasuredTemplateManagement.js"
import {callbackForWallTools, installWallToolsControls, initWallTools} from "/scripts/canvas/WallTools.js"
import {callbackForSnapToGrid, installSnapSuppression, installSnapToGrid} from "/scripts/canvas/SnapToGridTool.js"
import {installTokenEraser} from "/scripts/canvas/TokenEraserTool.js"
import {callbackForEasyTarget} from "/scripts/canvas/EasyTarget.js"
import {initDirectionalArrows} from "/scripts/canvas/DirectionalArrows.js"
import {installHoverRemoval} from "/scripts/interface/RemoveHover.js"
import {installUiProximityFocus} from "/scripts/interface/UiProximityFocus.js"
import {installDrawingToolsControls, removeFoundryDrawingSettingsButtons} from "/scripts/drawings/DrawingTools.js"
import DrawingHud from "/scripts/drawings/DrawingHud.js"
import {installUtilityControls} from "/scripts/interface/UtilityControls.js"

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
const measuredTemplateManager = MeasuredTemplateManager.init()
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

function findCanvas() {
  return document.querySelector("canvas#board") || document.querySelector("body > canvas") || document.querySelector("canvas")
}

// A finger is much less precise than a mouse: the second click of a double-click may land this far from the first one (Foundry: 5px)
let _defaultDoubleClickDistance = null

function setUsingTouch(usingTouch) {
  const mouseInteractionManager = foundry.canvas.interaction.MouseInteractionManager
  _usingTouch = usingTouch
  _defaultDoubleClickDistance ??= mouseInteractionManager.DOUBLE_CLICK_DISTANCE_PX
  mouseInteractionManager.DOUBLE_CLICK_DISTANCE_PX = usingTouch ? getSetting(DOUBLE_TAP_DISTANCE) : _defaultDoubleClickDistance
  if (usingTouch) {
    mouseInteractionManager.LONG_PRESS_DURATION_MS = 99999999
    document.body.classList.add("touchvtt-using-touch")

    if (getSetting(REMOVE_HOVER_EFFECTS) || false) installHoverRemoval()
  } else {
    mouseInteractionManager.LONG_PRESS_DURATION_MS = 500
    document.body.classList.remove("touchvtt-using-touch")
  }
}

console.log(`${MODULE_DISPLAY_NAME} booting ...`)

Hooks.on("getSceneControlButtons", controls => {
  if (getSetting(CORE_FUNCTIONALITY) || false) {
    installMeasurementTemplateEraser(controls)
    installWallToolsControls(controls)
    installDrawingToolsControls(controls)
    installSnapToGrid(controls)
    installTokenEraser(controls)
  }
})

Hooks.on("renderSceneControls", controls => {
  if (getSetting(CORE_FUNCTIONALITY) || false) {
    installUtilityControls()
    removeFoundryDrawingSettingsButtons()
  }
})

let drawingHud = null

Hooks.once("init", () => {
  registerTouchSettings()

  if (getSetting(CORE_FUNCTIONALITY) || false) {
    installSmallScreenWarningFilter()
    installUiProximityFocus() // (before the touch manager of the canvas, which swallows the touches that land on it)

    try {
      drawingHud = new DrawingHud()
      drawingHud.installWrappers()
    } catch (e) {
      console.warn(`${MODULE_DISPLAY_NAME}: the buttons for selected drawings are unavailable`, e)
    }

    if (!getSetting(DISABLE_DRAGDROP)) {
      ;["renderDocumentDirectory", "renderDirectoryApplication", "changeSidebarTab"].forEach(hook => {
        Hooks.on(hook, function (directory) {
          windowAppAdapter.fixDirectoryScrolling(directory, _usingTouch)
        })
      })
    }

    initDirectionalArrows()
    installSnapSuppression()
    measuredTemplateManager.initMeasuredTemplateManagement()
    initWallTools()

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

        if (!args[0]) {
          return originalMethod.call(this, event, ...args)
        }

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
        if (canvasTouchPointerEventsManager && args[0]) {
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
                  dispatchModifiedEvent(args[0], "pointerdown", {button: 2, buttons: 2})
                }
              })
              canvasLongPressTimeout = startCanvasTimer(getSetting(CANVAS_PING), getSetting(CANVAS_LONG_PRESS_TIMEOUT), () => {
                if (canvasTouchPointerEventsManager.touchIds.length < 2) {
                  canvas.currentMouseManager = this
                  this.callbacks["longPress"](args[0], args[0].interactionData.origin)
                }
              })
            } else if (!["clickRight"].includes(event)) {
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

    // This wrap is used for wall chaining: when the chain button is active, pretend we are holding Ctrl
    wrapMethod(
      "game.keyboard.isModifierActive",
      function (originalMethod, modifier) {
        return originalMethod.call(this, modifier) || callbackForWallTools(modifier)
      },
      "MIXED",
    )

    // A tap on a button makes Foundry show its tooltip (the pointerenter that a tap causes starts TooltipManager#activate, called with just
    // the element), and it stays until something else is tapped: that is a hover effect that no stylesheet has anything to do with. With
    // "Remove hover effects" on, there are no tooltips while a finger is used. A tooltip that something asks for (with text, html or other
    // options) is left alone.
    if (foundry.helpers?.interaction?.TooltipManager) {
      wrapMethod(
        "foundry.helpers.interaction.TooltipManager.prototype.activate",
        function (originalMethod, element, options, ...rest) {
          const requested = options && Object.keys(options).length > 0
          if (!requested && getSetting(REMOVE_HOVER_EFFECTS) && document.body.classList.contains("touchvtt-using-touch")) return
          return originalMethod.call(this, element, options, ...rest)
        },
        "MIXED",
      )
    }

    // Adapter for various touch events in windows
    windowAppAdapter = WindowAppAdapter.init()
  } else {
    console.info(`${MODULE_DISPLAY_NAME} is active, but core functionality has been disabled in the settings.`)
  }
})

Hooks.on("canvasReady", function () {
  if (getSetting(CORE_FUNCTIONALITY) || false) {
    // This (together with the hud init in the ready hook) gives the user a touch-friendly UI for pre-made templates (like from an automatic "Place Measured Template" chat button, or MidiQOL)
    // In v14 templates are regions, and the previews are those of the Region layer
    templateLayer()?.preview?.on("childAdded", measuredTemplateManager.onTemplatePreviewCreated.bind(measuredTemplateManager))
    templateLayer()?.preview?.on("childRemoved", measuredTemplateManager.onTemplatePreviewRemoved.bind(measuredTemplateManager))
  }
})

Hooks.on("ready", function () {
  if (getSetting(CORE_FUNCTIONALITY) || false) {
    try {
      const canvasElem = findCanvas()
      if (canvasElem) {
        // This sets up the main listener on the canvas
        // It keeps track of touches and handles pan/zoom gestures
        canvasTouchPointerEventsManager = CanvasTouchPointerEventsManager.init(canvasElem)

        // The measured template hud mentioned in the canvasReady hook
        measuredTemplateManager.initMeasuredTemplateHud(canvasTouchPointerEventsManager)

        try {
          new PlacedTemplateHud({templateManager: measuredTemplateManager}).init()
        } catch (e) {
          console.warn(`${MODULE_DISPLAY_NAME}: the buttons for placed templates are unavailable`, e)
        }

        try {
          drawingHud?.init()
        } catch (e) {
          console.warn(`${MODULE_DISPLAY_NAME}: the buttons for selected drawings are unavailable`, e)
        }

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
