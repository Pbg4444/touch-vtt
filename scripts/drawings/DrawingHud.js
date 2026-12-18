import FoundryCanvas from "/scripts/foundry/Canvas.js"
import {controlPlaceable, clearHover} from "/scripts/placeables/Placeables.js"
import {getSetting, DRAWING_BUTTONS} from "/scripts/settings/TouchSettings.js"
import {listenForTaps} from "/scripts/input/TapDetection.js"
import {wrapMethod} from "/scripts/foundry/LibWrapper.js"
import {placeButtons, syncScale, cycleDistance} from "/scripts/templates/PlacedTemplateHud.js"
import DrawingPanel from "/scripts/drawings/DrawingPanel.js"
import PreviewClearHold from "/scripts/placeables/PreviewClearHold.js"
import {stateFromData, updateFor, readDrawingDefaults, writeDrawingDefaults, distanceToDrawingOutline} from "/scripts/drawings/Drawings.js"
import {toolAllowsSelecting} from "/scripts/placeables/SelectionRules.js"

const HUD_ID = "touch-drawing-hud"

// Settings and delete buttons next to the selected drawings. A change in the settings applies to all of them.
export default class DrawingHud {
  constructor() {
    this._element = null
    this._panel = null
    this._window = null
    this._frame = null
    this._own = 0
    this._hold = new PreviewClearHold()
  }

  init() {
    const refresh = () => this.refresh()
    Hooks.on("controlDrawing", refresh)
    Hooks.on("deleteDrawing", () => setTimeout(refresh, 0))
    Hooks.on("updateDrawing", document => {
      // A change from elsewhere (another player, an undo) shows in the open panel
      if (this._own === 0 && this._panel && this._selected().some(drawing => drawing.document === document)) this._syncPanel()
    })
    Hooks.on("canvasTearDown", () => {
      this._hold.cancel()
      this.hide()
    })
    // With the buttons on a drawing doesn't look hovered, whatever way it got hovered
    Hooks.on("refreshDrawing", drawing => {
      if (drawing.hover && !drawing.controlled && this.interceptsSelection()) clearHover(drawing)
    })
    // See PreviewClearHold
    Hooks.on("preUpdateDrawing", (document, changes) => {
      if ("x" in changes || "y" in changes) this._hold.moveSent()
    })
    Hooks.on("updateDrawing", (document, changes) => {
      if ("x" in changes || "y" in changes) this._hold.updateArrived()
    })

    Hooks.on("canvasReady", () => this._attachTapListeners())
    if (canvas.ready) this._attachTapListeners()
  }

  // At "init": the drawings of the first scene are drawn before "ready", and their mouse managers keep the methods they got then
  installWrappers() {
    const hud = this
    // While the buttons are on, drawings are selected by us only (see selectAt): Foundry's selections are refused
    wrapMethod(
      "foundry.canvas.placeables.Drawing.prototype.control",
      function (callOriginal, ...args) {
        if (hud._ownSelection || !hud.interceptsSelection()) return callOriginal(...args)
        return false
      },
      "MIXED",
    )
    // A hovered drawing's outline looks like half a selection. (Only its look: it can still be pressed and dragged.)
    wrapMethod(
      "foundry.canvas.placeables.Drawing.prototype._onHoverIn",
      function (callOriginal, ...args) {
        const result = callOriginal(...args)
        if (hud.interceptsSelection() && !this.controlled) clearHover(this)
        return result
      },
      "MIXED",
    )

    // Held back clear of the drag preview, see PreviewClearHold
    wrapMethod(
      "foundry.canvas.layers.DrawingsLayer.prototype.clearPreviewContainer",
      function (callOriginal, ...args) {
        hud._hold.release() // a clear that comes while one is held back: the held one goes first
        const dragged = this.preview?.children?.some(child => child._original)
        if (!document.body.classList.contains("touchvtt-using-touch") || !dragged) return callOriginal(...args)
        hud._hold.hold(this)
      },
      "MIXED",
    )
  }

  // Are drawings selected by us? Whenever the buttons are on and the tool selects. (Not with the text tool: Foundry selects the text it
  // has just made to be typed in.)
  interceptsSelection() {
    return (
      !!canvas.ready &&
      canvas.drawings.active &&
      !!getSetting(DRAWING_BUTTONS) &&
      game.activeTool !== "text" &&
      toolAllowsSelecting("drawing")
    )
  }

  // In the select tool a press selects (for the drag that follows), with a drawing tool only a tap
  _attachTapListeners() {
    const view = canvas.app.view
    if (this._tapView === view) return
    this._tapView = view
    listenForTaps(view, {
      onPress: evt => this.selectAt(FoundryCanvas.clientToCanvas(evt.clientX, evt.clientY), {press: true}),
      onTap: point => this.selectAt(point),
    })
  }

  // The drawings at a point of the canvas, the smallest first (the order of the cycling)
  _candidatesAt(world) {
    const result = []
    for (const drawing of canvas.drawings.placeables) {
      if (drawing.destroyed || !drawing.document.id || !drawing.visible) continue
      const document = drawing.document
      if (!document.canUserModify(game.user, "update") && !document.canUserModify(game.user, "delete")) continue
      // A little more than the drawing itself: a line is thinner than a finger
      const pad = Math.max(Number(document.strokeWidth) / 2 || 0, 12)
      const bounds = drawing.bounds.clone().pad(pad, pad)
      if (bounds.contains(world.x, world.y))
        result.push({
          drawing,
          size: bounds.width * bounds.height,
          edge: distanceToDrawingOutline(drawing, world),
        })
    }
    return result.sort((a, b) => a.size - b.size)
  }

  // Selects the drawing whose edge is nearest a point of the screen. Another tap on the same spot moves on to the next bigger one, a tap
  // on nothing lets go.
  selectAt(point, {press = false} = {}) {
    const layer = canvas.drawings
    if (!this.interceptsSelection()) return
    if (press && game.activeTool !== "select") return
    const candidates = this._candidatesAt(FoundryCanvas.screenToWorld(point))
    const controlled = layer.controlled
    if (candidates.length === 0) {
      if (!press && controlled.length > 0) layer.releaseAll()
      return
    }
    const current = controlled.length === 1 ? candidates.findIndex(c => c.drawing === controlled[0]) : -1
    let index = candidates.reduce((best, c, i) => (c.edge < candidates[best].edge ? i : best), 0)
    if (press) {
      if (current >= 0) return // pressing the selected drawing is for dragging it
    } else {
      const nearSame = this._lastTap && Math.hypot(point.x - this._lastTap.x, point.y - this._lastTap.y) <= cycleDistance()
      if (current >= 0 && nearSame) index = (current + 1) % candidates.length
      this._lastTap = {x: point.x, y: point.y}
    }
    const target = candidates[index].drawing
    if (controlled.length === 1 && controlled[0] === target) return
    this._ownControl(target)
  }

  _ownControl(drawing) {
    this._ownSelection = true
    try {
      controlPlaceable(drawing)
    } finally {
      this._ownSelection = false
    }
  }

  // The drawings that these buttons are for: the selected ones that the user may change
  _selected() {
    const layer = canvas.drawings
    if (!canvas.ready || !layer.active || !getSetting(DRAWING_BUTTONS)) return []
    // (Not while one is dragged or edited. A drawing tool leaves a preview after a tap: that doesn't count)
    if (layer.preview?.children?.some(child => child._original || child.previewType === "controls")) return []
    return layer.controlled.filter(
      drawing => !drawing.destroyed && drawing.document.id && drawing.document.canUserModify(game.user, "update"),
    )
  }

  refresh() {
    const selected = this._selected()
    if (selected.length === 0) {
      this._hideButtons()
    } else {
      this._ensureElement()
      const deletable = selected.some(drawing => drawing.document.canUserModify(game.user, "delete"))
      this._element.querySelector(".delete").hidden = !deletable
      this._element.hidden = false
      if (this._panel) this._syncPanel()
      this.updatePosition()
    }
    this._watch()
  }

  _hideButtons() {
    this._closePanel()
    if (this._element) this._element.hidden = true
  }

  hide() {
    this._hideButtons()
    if (this._frame != null) {
      cancelAnimationFrame(this._frame)
      this._frame = null
    }
  }

  // Follows the drawings while the canvas is panned or zoomed, as long as there is something selected
  _watch() {
    if (canvas.ready && canvas.drawings.controlled.length > 0) {
      if (this._frame == null) {
        this._frame = requestAnimationFrame(() => {
          this._frame = null
          const selected = this._selected()
          if (selected.length === 0) this._hideButtons()
          else if (this._element?.hidden) this.refresh()
          else this.updatePosition()
          this._watch()
        })
      }
    } else if (this._frame != null) {
      cancelAnimationFrame(this._frame)
      this._frame = null
    }
  }

  // The buttons sit next to the selection (all of it, if there are several)
  updatePosition() {
    syncScale()
    const element = this._element
    const selected = this._selected()
    if (!element || selected.length === 0) return
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity
    for (const drawing of selected) {
      const bounds = drawing.bounds
      left = Math.min(left, bounds.x)
      top = Math.min(top, bounds.y)
      right = Math.max(right, bounds.x + bounds.width)
      bottom = Math.max(bottom, bounds.y + bounds.height)
    }
    const a = FoundryCanvas.worldToScreen({x: left, y: top})
    const b = FoundryCanvas.worldToScreen({x: right, y: bottom})
    const outline = [a, {x: b.x, y: a.y}, b, {x: a.x, y: b.y}]
    const origin = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}
    const width = element.offsetWidth
    const height = element.offsetHeight
    const {center, edge, below} = placeButtons({
      outline,
      origin,
      icon: {left: 0, right: 0, top: 0, bottom: 0},
      width,
      height,
      anchorX: origin.x,
      viewWidth: window.innerWidth,
      viewHeight: window.innerHeight,
      preferNearest: false,
    })
    element.style.left = `${Math.round(center)}px`
    element.style.top = `${Math.round(edge)}px`
    element.classList.toggle("below", below)
  }

  _ensureElement() {
    if (this._element) return
    const element = document.createElement("div")
    element.id = HUD_ID
    element.hidden = true
    element.innerHTML = `
      <div class="buttons placeable-hud">
        <div class="control-icon settings" title="Drawing settings"><i class="fas fa-palette"></i></div>
        <div class="control-icon delete" title="Delete drawings"><i class="fas fa-trash"></i></div>
      </div>`
    element.querySelector(".settings").addEventListener("pointerdown", evt => {
      evt.preventDefault()
      this._panel ? this._closePanel() : this._openPanel()
    })
    element.querySelector(".delete").addEventListener("pointerdown", evt => {
      evt.preventDefault()
      this.delete()
    })
    document.body.append(element)
    this._element = element
  }

  // The panel shows the values of the first selected drawing
  _syncPanel() {
    const first = this._selected()[0]
    if (first) this._panel?.setState(stateFromData(first.document))
  }

  async _openPanel() {
    const first = this._selected()[0]
    if (!first || this._panel) return
    const count = this._selected().length
    const panel = new DrawingPanel({
      state: stateFromData(first.document),
      onChange: (keys, state) => this.apply(updateFor(keys, state)),
    })
    this._panel = panel
    this._element.querySelector(".settings").classList.add("active")
    this._window = await openPanelWindow({
      id: "touch-vtt-drawing-settings",
      title: count > 1 ? `${count} Drawings` : "Drawing",
      panel,
      anchor: this._element.querySelector(".settings"),
      onClosed: () => {
        panel.destroy()
        if (this._panel === panel) this._panel = null
        this._window = null
        this._element?.querySelector(".settings")?.classList.remove("active")
      },
    })
    // The selection can be gone while the window was opening
    if (this._panel !== panel) this._window?.close()
  }

  _closePanel() {
    // (The content goes in onClosed: Foundry's closing animation would play on an empty window)
    const window = this._window
    this._window = null
    this._panel?.flush()
    this._panel = null
    this._element?.querySelector(".settings")?.classList.remove("active")
    window?.close()
  }

  // The same change for all the selected drawings, in one update
  async apply(update) {
    const updates = this._selected().map(drawing => ({
      _id: drawing.id,
      ...update,
    }))
    if (updates.length === 0 || Object.keys(update).length === 0) return
    this._own++
    try {
      await canvas.scene.updateEmbeddedDocuments("Drawing", updates)
    } finally {
      this._own--
    }
  }

  delete() {
    const ids = canvas.drawings.controlled.filter(drawing => drawing.document.canUserModify(game.user, "delete")).map(drawing => drawing.id)
    if (ids.length === 0) return
    this.hide()
    canvas.scene.deleteEmbeddedDocuments("Drawing", ids)
  }
}

// Made when needed: Foundry's classes aren't there when the module loads
function windowClass(id) {
  const {ApplicationV2} = foundry.applications.api
  return class DrawingPanelWindow extends ApplicationV2 {
    static DEFAULT_OPTIONS = {
      id,
      classes: ["touch-vtt-drawing-window"],
      window: {title: "Drawing", resizable: false, minimizable: false},
      position: {width: 440, height: "auto"},
    }

    constructor(options, panel, onClosed) {
      super(options)
      this.panel = panel
      this._onClosed = onClosed
    }

    async _renderHTML() {
      return this.panel.element
    }

    _replaceHTML(result, content) {
      content.replaceChildren(result)
    }

    _onClose(options) {
      super._onClose(options)
      this._onClosed()
    }

    // Kept on the screen when it is shown, and whenever a section is opened or closed
    _onRender(context, options) {
      super._onRender(context, options)
      if (!this._toggleWired) {
        this._toggleWired = true
        // (toggle doesn't bubble, but it can be captured)
        this.element.addEventListener("toggle", () => requestAnimationFrame(() => this.keepOnScreen()), true)
      }
      this.keepOnScreen()
    }

    keepOnScreen() {
      // (Not the bounding rectangle: it is wrong before the window has been placed, and while it animates)
      const {top, left} = this.position
      const width = this.element?.offsetWidth
      const height = this.element?.offsetHeight
      if (![top, left, width, height].every(Number.isFinite) || !width || !height) return
      const newTop = Math.min(Math.max(top, 8), Math.max(8, window.innerHeight - height - 8))
      const newLeft = Math.min(Math.max(left, 8), Math.max(8, window.innerWidth - width - 8))
      if (Math.abs(newTop - top) >= 1 || Math.abs(newLeft - left) >= 1) this.setPosition({top: newTop, left: newLeft})
    }
  }
}

// Next to the button that was pressed: on its right, or on its left if there is no room
function positionNextTo(button, width) {
  const rect = button?.getBoundingClientRect()
  if (!rect || rect.width === 0) return {left: Math.max(8, (window.innerWidth - width) / 2), top: 80}
  const left = rect.right + 8 + width <= window.innerWidth - 8 ? rect.right + 8 : Math.max(8, rect.left - 8 - width)
  return {left, top: Math.max(8, rect.top)}
}

// Shows a DrawingPanel in a window next to an element. onClosed() is called when the window has been closed.
export async function openPanelWindow({id, title, panel, anchor, onClosed}) {
  const width = Math.min(440, window.innerWidth - 16)
  const PanelWindow = windowClass(id)
  const panelWindow = new PanelWindow(
    {
      window: {title},
      position: {...positionNextTo(anchor, width), width},
    },
    panel,
    onClosed,
  )
  await panelWindow.render({force: true})
  return panelWindow
}

// The settings for new drawings, in the same panel (in place of 13's "Drawing Configuration" and 14's palette)
let defaultsWindow = null

// Its button is only there with the drawings: on another layer the window goes too
Hooks.on("activateCanvasLayer", layer => {
  if (layer !== canvas.drawings) defaultsWindow?.close()
})

export async function openDrawingDefaults() {
  if (defaultsWindow) {
    defaultsWindow.close()
    return
  }
  const panel = new DrawingPanel({
    state: stateFromData(readDrawingDefaults()),
    onChange: (keys, state) => writeDrawingDefaults(updateFor(keys, state)),
  })
  defaultsWindow = await openPanelWindow({
    id: "touch-vtt-drawing-defaults",
    title: "Drawing Defaults",
    panel,
    anchor: document.querySelector('#scene-controls [data-tool="touchDrawingDefaults"]'),
    onClosed: () => {
      panel.destroy()
      defaultsWindow = null
    },
  })
}
