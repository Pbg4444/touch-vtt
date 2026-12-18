// What the drawing settings need of a drawing. A "state" is the values they show (named as a drawing's fields; the fill's mode is derived)

import {distanceToEdge, distanceToSegment} from "/scripts/templates/Templates.js"

export const STROKE_WIDTH_MAX = 200
export const FONT_SIZE_RANGE = {min: 8, max: 256}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

// A color as #rrggbb, or null. A drawing holds a Color, the saved defaults hold a string.
function cssColor(color) {
  const css = typeof color === "string" ? color : color?.css
  return HEX_COLOR.test(css ?? "") ? css.toLowerCase() : null
}

const number = (value, fallback) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value) : fallback)

// From a drawing, or the saved defaults for new ones
export function stateFromData(data = {}) {
  const user = game.user.color.css
  const texture = typeof data.texture === "string" ? data.texture : ""
  return {
    strokeWidth: number(data.strokeWidth, 8),
    strokeColor: cssColor(data.strokeColor) ?? user,
    strokeAlpha: number(data.strokeAlpha, 1),
    fillOn: data.fillType != null ? data.fillType !== CONST.DRAWING_FILL_TYPES.NONE : !!texture,
    fillColor: cssColor(data.fillColor) ?? user,
    fillAlpha: number(data.fillAlpha, 0.5),
    texture,
    text: typeof data.text === "string" ? data.text : "",
    fontFamily: data.fontFamily || CONFIG.defaultFontFamily,
    fontSize: number(data.fontSize, 48),
    textColor: cssColor(data.textColor) ?? "#ffffff",
    textAlpha: number(data.textAlpha, 1),
  }
}

// A texture: pattern, a color: solid, neither: none
export function fillMode(state) {
  const types = CONST.DRAWING_FILL_TYPES
  return state.texture ? types.PATTERN : state.fillOn ? types.SOLID : types.NONE
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

export function updateFor(keys, state) {
  const update = {}
  for (const key of keys) {
    switch (key) {
      case "strokeWidth":
        update.strokeWidth = Math.round(clamp(state.strokeWidth, 0, STROKE_WIDTH_MAX))
        break
      case "fontSize":
        update.fontSize = Math.round(clamp(state.fontSize, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max))
        break
      case "strokeAlpha":
      case "fillAlpha":
      case "textAlpha":
        update[key] = clamp(state[key], 0, 1)
        break
      case "texture":
        update.texture = state.texture || null
        break
      case "fillOn":
        break // only through the mode, below
      default:
        update[key] = state[key]
    }
  }
  if (["fillOn", "fillColor", "texture"].some(key => keys.has(key))) update.fillType = fillMode(state)
  return update
}

export function fontChoices() {
  return foundry.applications.settings.menus.FontConfig.getAvailableFontChoices()
}

// Foundry's client setting for the defaults of new drawings
function defaultsKey() {
  const DrawingsLayer = foundry.canvas.layers.DrawingsLayer
  return game.release.generation >= 14 ? DrawingsLayer.paletteClass.SETTING_KEY : DrawingsLayer.DEFAULT_CONFIG_SETTING
}

export function readDrawingDefaults() {
  return foundry.utils.deepClone(game.settings.get("core", defaultsKey()) ?? {})
}

export async function writeDrawingDefaults(update) {
  await game.settings.set("core", defaultsKey(), {...readDrawingDefaults(), ...update})
}

// How far a point of the canvas is from the real outline of a drawing (a shape without a size: from its bounds)
export function distanceToDrawingOutline(drawing, point) {
  const {x, y, rotation, shape, fillType} = drawing.document
  const {width, height, points} = shape
  // Into the shape's coordinates (it turns around its middle)
  const radians = -Math.toRadians(rotation)
  const dx = point.x - (x + width / 2)
  const dy = point.y - (y + height / 2)
  const local = {
    x: width / 2 + dx * Math.cos(radians) - dy * Math.sin(radians),
    y: height / 2 + dx * Math.sin(radians) + dy * Math.cos(radians),
  }
  const hasArea = width > 0 && height > 0
  if (shape.type === "r" && hasArea) return distanceToEdge({x: 0, y: 0, width, height}, local)
  if (shape.type === "e" && hasArea) {
    const a = width / 2,
      b = height / 2
    return Math.abs(1 - Math.hypot((local.x - a) / a, (local.y - b) / b)) * Math.min(a, b)
  }
  if (points.length >= 4) {
    const closed = fillType !== CONST.DRAWING_FILL_TYPES.NONE
    let best = Infinity
    const last = closed ? points.length : points.length - 2
    for (let i = 0; i < last; i += 2) {
      const j = (i + 2) % points.length
      best = Math.min(best, distanceToSegment(local, points[i], points[i + 1], points[j], points[j + 1]))
    }
    return best
  }
  return distanceToEdge(drawing.bounds, point)
}

export function pickTexture(current, callback) {
  const FilePicker = foundry.applications.apps.FilePicker.implementation
  new FilePicker({type: "imagevideo", current, callback}).browse()
}
