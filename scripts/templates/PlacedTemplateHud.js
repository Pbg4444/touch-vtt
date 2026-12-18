import FoundryCanvas from "/scripts/foundry/Canvas.js"
import {controlPlaceable, clearHover} from "/scripts/placeables/Placeables.js"
import {
  usesRegions,
  isRegion,
  isNormalRegion,
  hudLayers,
  hudHooks,
  hudLayerPaths,
  templateLayer,
  templatePlaceablePath,
  templateHook,
  templateContainsPoint,
  distanceToEdge,
  distanceToRegionOutline,
  templateModeActive,
  canRotateTemplate,
  isPointedTemplate,
  rawTemplateColor,
  templateColorUpdate,
  rotatePlacedTemplate,
  regionOutline,
  regionOrigin,
} from "/scripts/templates/Templates.js"
import {toolAllowsSelecting} from "/scripts/placeables/SelectionRules.js"
import {
  getSetting,
  TEMPLATE_BUTTONS,
  TEMPLATE_BUTTONS_AT_EDGE,
  TEMPLATE_ROTATE_STEP,
  SELECT_WITH_ANY_TOOL,
} from "/scripts/settings/TouchSettings.js"
import {listenForTaps} from "/scripts/input/TapDetection.js"
import {palette, touchPalette} from "/scripts/settings/PaletteColors.js"
import {wrapMethod} from "/scripts/foundry/LibWrapper.js"
import PreviewClearHold from "/scripts/placeables/PreviewClearHold.js"
import {templateButtonScale, applyButtonScale} from "/scripts/interface/UiScale.js"

const HUD_ID = "touch-placed-template-hud"
// Sizes in px that go with the stylesheet, before they are multiplied by the scale of the buttons (see syncScale)
const MARGIN_SIZE = 12 // between the template and the HUD
const PALETTE_SIZE = 222 // 4 swatches of 44px, 3 gaps of 8px, padding and border
let MARGIN = MARGIN_SIZE
let PALETTE_WIDTH = PALETTE_SIZE
let PALETTE_HEIGHT = PALETTE_SIZE

const SAFE = 8 // px kept free at the edges of the screen
const ICON_HALF = 24 // half the size of a template's control icon: the place that was tapped, and regions (no control icon), get a box of that size
const MOVE_WAIT = 1500 // ms to wait for the update of a moved template (the buttons stay away until it has arrived)

export function syncScale() {
  applyButtonScale()
  const scale = templateButtonScale()
  MARGIN = MARGIN_SIZE * scale
  PALETTE_WIDTH = PALETTE_HEIGHT = PALETTE_SIZE * scale
}

// The color of a template as #rrggbb (the document holds a Color, or nothing)
function templateColor(document) {
  return rawTemplateColor(document)?.css ?? "#ff0000"
}

// Does an update move a template? A region's position is in its shapes, which our own rotation changes too (not a move)
let lastOwnRotation = 0
function isMove(document, changes) {
  if (!isRegion(document)) return "x" in changes || "y" in changes
  return "shapes" in changes && Date.now() - lastOwnRotation > 1000
}

// How close a tap has to be to the one before to be "the same spot" (cycling through what overlaps there)
export function cycleDistance() {
  return Math.max(8, foundry.canvas.interaction.MouseInteractionManager.DOUBLE_CLICK_DISTANCE_PX / 4)
}

// How long after making a template Foundry's selection of it is still the one that selects the new template
const JUST_MADE_WAIT = 3000

// How long after a press the selection of a region still counts as made by that press
const PRESS_WAIT = 1000

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

// The points of a shape (PIXI.Circle, Rectangle or Polygon), in its own coordinates
function shapePoints(shape, steps = 48) {
  if (Array.isArray(shape.points)) {
    const points = []
    for (let i = 0; i + 1 < shape.points.length; i += 2) points.push({x: shape.points[i], y: shape.points[i + 1]})
    return points.length > 2 ? points : null
  }
  if (typeof shape.radius === "number") {
    const {x = 0, y = 0, radius} = shape
    return Array.from({length: steps}, (_, i) => ({
      x: x + radius * Math.cos((2 * Math.PI * i) / steps),
      y: y + radius * Math.sin((2 * Math.PI * i) / steps),
    }))
  }
  if (typeof shape.width === "number" && typeof shape.height === "number") {
    const {x = 0, y = 0, width, height} = shape
    return [
      {x, y},
      {x: x + width, y},
      {x: x + width, y: y + height},
      {x, y: y + height},
    ]
  }
  return null
}

// The highest and lowest point of a polygon over a horizontal span (null if the polygon isn't there at all)
function verticalExtent(polygon, left, right) {
  let top = Infinity
  let bottom = -Infinity
  const samples = 9
  for (let i = 0; i < samples; i++) {
    const x = left + ((right - left) * i) / (samples - 1)
    for (let k = 0; k < polygon.length; k++) {
      const a = polygon[k]
      const b = polygon[(k + 1) % polygon.length]
      if ((a.x <= x && x < b.x) || (b.x <= x && x < a.x) || (i === samples - 1 && a.x === x && b.x === x)) {
        const y = b.x === a.x ? a.y : a.y + ((x - a.x) * (b.y - a.y)) / (b.x - a.x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
        if (b.x === a.x) {
          top = Math.min(top, b.y)
          bottom = Math.max(bottom, b.y)
        }
      }
    }
  }
  return top <= bottom ? {top, bottom} : null
}

/**
 * Where the buttons go: next to the template without covering it, or its source button. Above it or below it, depending on what is
 * closest to the source (cones and lines can be long and point anywhere, so their bounding box can be far from where you tapped),
 * and always on the screen. The shape's real outline is used, not its bounding box.
 *  - outline: the template's outline in screen coordinates, origin: its source, icon: the source button's rectangle
 *  - anchorX: where the buttons are centered horizontally
 * Returns the horizontal center, the vertical edge that is next to the template, and whether the buttons are below the template.
 */
export function placeButtons({outline, origin, icon, anchorX, width, height, viewWidth, viewHeight, preferNearest}) {
  const center = clamp(anchorX, width / 2 + MARGIN, viewWidth - width / 2 - MARGIN)
  const span = [center - width / 2, center + width / 2]
  let extent = outline ? verticalExtent(outline, span[0], span[1]) : null
  if (icon.left < span[1] && icon.right > span[0]) {
    extent = {top: Math.min(extent?.top ?? Infinity, icon.top), bottom: Math.max(extent?.bottom ?? -Infinity, icon.bottom)}
  }
  if (!extent) extent = {top: origin.y, bottom: origin.y}
  const aboveEdge = extent.top - MARGIN
  const belowEdge = extent.bottom + MARGIN
  const fitsAbove = aboveEdge - height >= SAFE
  const fitsBelow = belowEdge + height <= viewHeight - SAFE
  let below
  if (fitsAbove && fitsBelow) {
    below = preferNearest && Math.abs(belowEdge + height / 2 - origin.y) < Math.abs(aboveEdge - height / 2 - origin.y)
  } else if (fitsAbove) {
    below = false
  } else if (fitsBelow) {
    below = true
  } else {
    below = viewHeight - belowEdge > aboveEdge // more room below than above
  }
  const edge = below ? clamp(belowEdge, SAFE, viewHeight - SAFE - height) : clamp(aboveEdge, SAFE + height, viewHeight - SAFE)
  return {center, edge, below}
}

// Buttons next to the selected template or region: rotate, color and delete. (While a template is placed, TouchMeasuredTemplateHud.)
export default class PlacedTemplateHud {
  constructor({templateManager}) {
    this._templateManager = templateManager
    this._element = null
    this._template = null
    this._frame = null
    this._hold = new PreviewClearHold()
  }

  init() {
    for (const hook of hudHooks("control"))
      Hooks.on(hook, (template, controlled) => {
        // One template at a time
        if (controlled && !this._releasing && this.interceptsSelection() && !isNormalRegion(template)) {
          this._releasing = true
          try {
            for (const other of [...templateLayer().controlled]) if (other !== template) other.release()
          } finally {
            this._releasing = false
          }
        }
        // A region that Foundry selects itself: its buttons go next to the press that selected it
        if (controlled && isNormalRegion(template) && this._lastPress && Date.now() - this._lastPress.time < PRESS_WAIT) {
          this._pressed = {
            template,
            x: this._lastPress.x,
            y: this._lastPress.y,
          }
        }
        this.refresh()
      })
    // While the buttons are on, templates are selected by us only (see selectAt): Foundry's selections are refused
    const hud = this
    wrapMethod(
      `${templatePlaceablePath()}.prototype.control`,
      function (callOriginal, ...args) {
        if (hud._own || !hud.interceptsSelection()) return callOriginal(...args)
        // ...except that of the template that this user has just made
        if (hud._justMade && Date.now() - hud._justMade < JUST_MADE_WAIT) {
          hud._justMade = null
          hud._selectLater(this)
          return true
        }
        return false
      },
      "MIXED",
    )
    if (usesRegions()) {
      wrapMethod(
        `${templatePlaceablePath()}.prototype._onHoverIn`,
        function (callOriginal, ...args) {
          if (hud._refusesHover(this)) return false
          return callOriginal(...args)
        },
        "MIXED",
      )
    }
    Hooks.on(templateHook("preCreate"), (document, data, options, userId) => {
      if (userId === game.user.id) this._justMade = Date.now()
    })
    // A moved template keeps its old position in the document until the update has come back: the buttons wait for it
    for (const hook of hudHooks("preUpdate"))
      Hooks.on(hook, (document, changes) => {
        if (isMove(document, changes)) {
          this._pendingMove = {id: document.id, time: Date.now()}
          if (this._pressed?.template?.document === document) this._pressed = null // the tapped point has moved with it
          this._hold.moveSent()
        }
      })
    // Held back clear of the drag preview, see PreviewClearHold
    for (const path of hudLayerPaths())
      wrapMethod(
        `${path}.prototype.clearPreviewContainer`,
        function (callOriginal, ...args) {
          hud._hold.release() // a clear that comes while one is held back: the held one goes first
          const touching = document.body.classList.contains("touchvtt-using-touch")
          const dragged = this.preview?.children?.some(child => child._original)
          if (!touching || !dragged) return callOriginal(...args)
          hud._hold.hold(this)
        },
        "MIXED",
      )
    for (const hook of hudHooks("delete")) Hooks.on(hook, () => setTimeout(() => this.refresh(), 0))
    for (const hook of hudHooks("update"))
      Hooks.on(hook, (document, changes) => {
        if (this._pendingMove?.id === document.id && isMove(document, changes)) {
          this._pendingMove = null
          this._hold.updateArrived()
        }
        if (this._template && this._template.document === document) this._syncColor()
      })
    Hooks.on("canvasTearDown", () => {
      this._hold.cancel()
      this._pendingMove = null
      this.hide()
    })
    Hooks.on("canvasReady", () => this._attachTapListeners())
    if (canvas.ready) this._attachTapListeners()
  }

  // A press on a source button, or a tap on a template's area, selects that template (Foundry would take the one on top)
  _attachTapListeners() {
    const view = canvas.app.view
    if (this._tapView === view) return
    this._tapView = view
    listenForTaps(view, {
      onPress: evt => {
        const point = FoundryCanvas.clientToCanvas(evt.clientX, evt.clientY)
        this._lastPress = {...FoundryCanvas.screenToWorld(point), time: Date.now()}
        // Pressing a source button starts dragging that template: it has to be selected before the drag starts
        this.selectAt(point, {iconOnly: true})
      },
      onTap: point => this.selectAt(point),
    })
  }

  // Are templates selected by us? Whenever the buttons are on, unless a template is being placed or the tool doesn't select
  interceptsSelection() {
    return (
      canvas.ready &&
      getSetting(TEMPLATE_BUTTONS) &&
      templateModeActive() &&
      !this._templateManager._touchMode &&
      toolAllowsSelecting("template")
    )
  }

  // v14 outside of Measured Template Mode Foundry selects regions with the select tool only. "Select canvas objects in drawing modes"
  // lets a tap with another tool select one too.
  _selectsRegionWithTool() {
    return (
      canvas.ready &&
      usesRegions() &&
      !templateModeActive() &&
      getSetting(TEMPLATE_BUTTONS) &&
      getSetting(SELECT_WITH_ANY_TOOL) &&
      game.activeTool !== "select"
    )
  }

  // v14: hovering a region changes its look like selecting does, so while the buttons are on only the selected one is hovered
  _refusesHover(template) {
    return usesRegions() && !this._own && !template.controlled && this.interceptsSelection()
  }

  // The template that was just made isn't ready to be selected at the very moment Foundry selects it: a moment later it is
  _selectLater(template) {
    setTimeout(() => {
      if (!template.destroyed && !template.controlled) this._ownControl(template)
    }, 0)
  }

  _ownControl(template) {
    this._own = true
    try {
      if (usesRegions()) controlPlaceable(template)
      else template.control({releaseOthers: true})
    } finally {
      this._own = false
    }
  }

  // How far a point of the screen is from the middle of a template's source button, if it is on it
  _iconDistance(template, point) {
    const icon = template.controlIcon
    if (!icon?.visible) return null
    const b = icon.getBounds()
    if (point.x < b.x || point.x > b.x + b.width || point.y < b.y || point.y > b.y + b.height) return null
    return Math.hypot(point.x - (b.x + b.width / 2), point.y - (b.y + b.height / 2))
  }

  // The templates that a press at a point of the screen can mean, the nearest first: those whose source button is under it (nearest
  // button first), then for v14 those whose area holds it (nearest edge first)
  _templatesAt(point, {iconOnly = false} = {}) {
    const world = FoundryCanvas.screenToWorld(point)
    const found = []
    for (const template of templateLayer().placeables) {
      if (template.destroyed || !template.document.id || !template.visible) continue
      const permissions = this.permissions(template)
      if (!permissions.modify && !permissions.delete) continue
      const iconDistance = this._iconDistance(template, point)
      if (iconDistance == null && (iconOnly || !templateContainsPoint(template, world))) continue
      const edge = iconDistance ?? (usesRegions() ? distanceToRegionOutline(template, world) : distanceToEdge(template.bounds, world))
      found.push({template, edge, source: iconDistance != null})
    }
    found.sort((a, b) => b.source - a.source || a.edge - b.edge)
    return {world, found}
  }

  // Selects the nearest template at a point of the screen, or if one there is selected, the next one (a source button is always itself)
  selectAt(point, {iconOnly = false} = {}) {
    if (!this.interceptsSelection() && !this._selectsRegionWithTool()) return
    const layer = templateLayer()
    if (!layer.active) return
    // (With a drawing tool a tap leaves a preview of the shape that wasn't drawn: that is not something that is dragged or drawn)
    const busy = layer.preview?.children?.some(child => !usesRegions() || child._previewType !== "creation")
    if (busy) return
    const {found, world} = this._templatesAt(point, {iconOnly})
    if (found.length === 0) return
    const current = layer.controlled.length === 1 ? found.findIndex(entry => entry.template === layer.controlled[0]) : -1
    const chosen = found[0].source || current < 0 ? found[0] : found[(current + 1) % found.length]
    const target = chosen.template
    // Where the template was tapped: the buttons go there (a source button is its own place, and has no tapped point)
    this._pressed = iconOnly || chosen.source ? null : {template: target, x: world.x, y: world.y}
    if (layer.controlled.length === 1 && layer.controlled[0] === target) return
    this._ownControl(target)
    // v14: a hovered region looks selected, and Foundry has hovered the one on top
    if (usesRegions()) {
      for (const other of layer.placeables) {
        if (other !== target && other.hover) clearHover(other)
      }
    }
  }

  // The one template this HUD is for right now, or null
  currentTemplate() {
    const layers = canvas.ready ? hudLayers() : []
    if (layers.length === 0) return null
    if (!getSetting(TEMPLATE_BUTTONS)) return null
    if (this._templateManager._touchMode) return null // a pre-made template is being placed
    if (layers.some(layer => layer.preview?.children?.length > 0)) return null
    const controlled = layers.flatMap(layer => layer.controlled)
    if (controlled.length !== 1) return null
    const template = controlled[0]
    if (template.destroyed || !template.document.id) return null
    const pending = this._pendingMove
    if (pending && pending.id === template.document.id) {
      if (Date.now() - pending.time < MOVE_WAIT) return null
      this._pendingMove = null
    }
    return template
  }

  permissions(template) {
    const document = template.document
    return {
      modify: document.canUserModify(game.user, "update"),
      delete: document.canUserModify(game.user, "delete"),
    }
  }

  refresh() {
    const template = this.currentTemplate()
    const permissions = template && this.permissions(template)
    if (!template || (!permissions.modify && !permissions.delete)) {
      this._hideButtons()
      this._watch()
      return
    }
    if (template !== this._template) this._showPalette(false)
    this._template = template
    this._ensureElement()
    this._element.querySelector(".color").hidden = !permissions.modify
    // (A region that isn't a template is turned with the controls that Foundry gives it)
    this._element.querySelector(".rotate").hidden = isNormalRegion(template) || !(permissions.modify && canRotateTemplate(template))
    if (!permissions.modify) this._showPalette(false)
    this._element.querySelector(".delete").hidden = !permissions.delete
    this._element.querySelector(".delete").title = isNormalRegion(template) ? "Delete region" : "Delete template"
    this._syncColor()
    this._element.hidden = false
    this.updatePosition()
    this._watch()
  }

  _hideButtons() {
    this._showPalette(false)
    this._template = null
    this._lock = null
    if (this._element) this._element.hidden = true
  }

  // Takes the buttons away and stops looking
  hide() {
    this._hideButtons()
    if (this._frame != null) {
      cancelAnimationFrame(this._frame)
      this._frame = null
    }
  }

  // Every frame while a template is selected, also while the buttons are away (no event says that a move is done)
  _watch() {
    if (hudLayers().some(layer => layer.controlled?.length > 0)) {
      if (this._frame == null) this._schedule()
    } else if (this._frame != null) {
      cancelAnimationFrame(this._frame)
      this._frame = null
    }
  }

  // Follows the template while the canvas is panned, zoomed or the template changes
  _schedule() {
    this._frame = requestAnimationFrame(() => {
      this._frame = null
      const template = this.currentTemplate()
      if (!template) {
        this._hideButtons()
      } else if (template !== this._template || this._element?.hidden) {
        this.refresh()
      } else {
        this.updatePosition()
      }
      this._watch()
    })
  }

  // The buttons sit next to where the template was tapped or its source, or at the edge of its area (see placeButtons). The palette
  // pops up from them on whichever side has room.
  updatePosition() {
    syncScale()
    const template = this._template
    const element = this._element
    if (!template || !element) return
    const document = template.document
    const bounds = template.bounds
    const toScreen = point => FoundryCanvas.worldToScreen(point)
    const topLeft = toScreen({x: bounds.x, y: bounds.y})
    const bottomRight = toScreen({
      x: bounds.x + bounds.width,
      y: bounds.y + bounds.height,
    })
    let origin, outline
    if (isRegion(template)) {
      // a region: the outline is its area, and it starts at the origin of its first shape
      origin = toScreen(regionOrigin(template))
      outline = regionOutline(template)?.map(toScreen) ?? null
    } else {
      origin = toScreen({x: document.x, y: document.y})
      outline = shapePoints(template.shape)?.map(point => toScreen({x: document.x + point.x, y: document.y + point.y})) ?? null
    }
    outline ??= [topLeft, {x: bottomRight.x, y: topLeft.y}, bottomRight, {x: topLeft.x, y: bottomRight.y}]
    const iconBounds = template.controlIcon?.getBounds()
    const around = point => ({
      left: point.x - ICON_HALF,
      right: point.x + ICON_HALF,
      top: point.y - ICON_HALF,
      bottom: point.y + ICON_HALF,
    })
    const icon =
      iconBounds?.width > 0 && iconBounds.height > 0
        ? {left: iconBounds.x, right: iconBounds.x + iconBounds.width, top: iconBounds.y, bottom: iconBounds.y + iconBounds.height}
        : around(origin)
    const pointed = isPointedTemplate(template) // (they start at their source, and can point anywhere)
    const width = element.offsetWidth
    const height = element.offsetHeight
    const atEdge = !!getSetting(TEMPLATE_BUTTONS_AT_EDGE)
    const tapped = !atEdge && this._pressed?.template === template ? toScreen(this._pressed) : null
    let {center, edge, below} = placeButtons({
      outline: atEdge ? outline : null,
      origin: tapped ?? origin,
      icon: tapped ? around(tapped) : icon,
      width,
      height,
      anchorX: atEdge ? (pointed ? origin.x : (topLeft.x + bottomRight.x) / 2) : (tapped ?? origin).x,
      viewWidth: window.innerWidth,
      viewHeight: window.innerHeight,
      preferNearest: atEdge ? pointed : true,
    })
    if (this._lock?.template === template) {
      // While a cone or a ray is being turned the buttons stay where they are on the map
      const locked = toScreen(this._lock)
      center = locked.x
      edge = locked.y
      below = this._lock.below
    } else {
      this._lock = null
      this._placement = {center, edge, below}
    }
    element.style.left = `${Math.round(center)}px`
    element.style.top = `${Math.round(edge)}px`
    element.classList.toggle("below", below)

    // Palette: above the buttons if it fits, otherwise below them, otherwise where there is more room
    const buttonsTop = below ? edge : edge - height
    const buttonsBottom = buttonsTop + height
    const roomAbove = buttonsTop - MARGIN
    const roomBelow = window.innerHeight - buttonsBottom - MARGIN
    const need = PALETTE_HEIGHT + MARGIN
    const paletteBelow = roomAbove >= need ? false : roomBelow >= need ? true : roomBelow > roomAbove
    element.classList.toggle("palette-below", paletteBelow)
    // ...and kept inside the screen sideways
    const halfPalette = PALETTE_WIDTH / 2
    const paletteCenter = Math.min(Math.max(center, halfPalette + MARGIN), window.innerWidth - halfPalette - MARGIN)
    element.querySelector(".palette").style.marginLeft = `${Math.round(paletteCenter - center)}px`
  }

  _syncColor() {
    if (!this._element || !this._template) return
    this._buildPalette()
    const current = templateColor(this._template.document).toLowerCase()
    this._element.querySelectorAll(".swatch").forEach(swatch => swatch.classList.toggle("selected", swatch.dataset.color === current))
    const picker = this._element.querySelector(".native-color")
    if (picker) picker.value = current
  }

  // The 16 colors of the player, or the color picker of the browser (an input over the color button)
  _buildPalette() {
    const colors = palette()
    const native = !touchPalette()
    const signature = colors.join() + native
    if (signature === this._paletteSignature) return
    this._paletteSignature = signature
    this._nativePalette = native
    const element = this._element
    const popup = element.querySelector(".palette")
    popup.hidden = true
    popup.innerHTML = native
      ? ""
      : colors.map(color => `<div class="swatch" data-color="${color}" style="background:${color}"></div>`).join("")
    const button = element.querySelector(".color")
    button.classList.remove("active")
    button.querySelector(".native-color")?.remove()
    if (native) {
      const picker = document.createElement("input")
      picker.type = "color"
      picker.className = "native-color"
      picker.addEventListener("change", () => this.setColor(picker.value))
      button.append(picker)
    }
    popup.querySelectorAll(".swatch").forEach(swatch =>
      swatch.addEventListener("pointerdown", evt => {
        evt.preventDefault()
        this.setColor(swatch.dataset.color)
        this._showPalette(false)
      }),
    )
  }

  _showPalette(show) {
    if (!this._element) return
    const palette = this._element.querySelector(".palette")
    if (palette.hidden === !show) return
    palette.hidden = !show
    this._element.querySelector(".color").classList.toggle("active", show)
  }

  _ensureElement() {
    if (this._element) return
    const element = document.createElement("div")
    element.id = HUD_ID
    element.hidden = true
    element.innerHTML = `
      <div class="buttons placeable-hud">
        <div class="control-icon rotate" title="Rotate"><i class="fas fa-rotate-right"></i></div>
        <div class="control-icon color" title="Change color"><i class="fas fa-palette"></i></div>
        <div class="control-icon delete" title="Delete template"><i class="fas fa-trash"></i></div>
      </div>
      <div class="palette" hidden></div>`
    element.querySelector(".rotate").addEventListener("pointerdown", evt => {
      evt.preventDefault()
      this._showPalette(false)
      this.rotate()
    })
    element.querySelector(".color").addEventListener("pointerdown", evt => {
      if (this._nativePalette) return // the color picker of the browser is what is tapped
      evt.preventDefault()
      this._showPalette(element.querySelector(".palette").hidden)
    })
    element.querySelector(".delete").addEventListener("pointerdown", evt => {
      evt.preventDefault()
      this.delete()
    })
    document.body.append(element)
    this._element = element
    this._buildPalette()
  }

  rotate() {
    const document = this._template?.document
    if (!document) return
    if (!this._lock && this._placement) {
      const {x, y} = FoundryCanvas.screenToWorld({
        x: this._placement.center,
        y: this._placement.edge,
      })
      this._lock = {
        template: this._template,
        x,
        y,
        below: this._placement.below,
      }
    }
    lastOwnRotation = Date.now()
    rotatePlacedTemplate(document, getSetting(TEMPLATE_ROTATE_STEP))
  }

  delete() {
    const template = this._template
    if (!template) return
    this.hide()
    template.document.delete()
  }

  setColor(color) {
    if (!this._template || !/^#[0-9a-f]{6}$/i.test(color)) return
    this._template.document.update(templateColorUpdate(this._template.document, color))
  }
}
