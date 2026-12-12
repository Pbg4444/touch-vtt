// What differs between Foundry 13 and 14 for drawings, and what the drawing settings need of a drawing: a "state" is the values that
// the settings show (the same names as the fields of a drawing, except that the mode of the fill is derived: see updateFor)

export const STROKE_WIDTH_MAX = 200
export const FONT_SIZE_RANGE = {min: 8, max: 256}

const HEX_COLOR = /^#[0-9a-f]{6}$/i

// A color as #rrggbb (the document holds a Color or a string, depending on the version), or null
export function cssColor(color) {
  const css = typeof color === "string" ? color : color?.css
  if (HEX_COLOR.test(css ?? "")) return css.toLowerCase()
  if (typeof color === "number" && Number.isFinite(color)) return "#" + Math.round(color).toString(16).padStart(6, "0")
  return null
}

const fillTypes = () => CONST.DRAWING_FILL_TYPES ?? {NONE: 0, SOLID: 1, PATTERN: 2}

const number = (value, fallback) => Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value) : fallback

// The values shown by the settings, from a drawing or from what is saved as the defaults for new ones
export function stateFromData(data = {}) {
  const user = cssColor(game.user?.color) ?? "#ffffff"
  const texture = typeof data.texture === "string" ? data.texture : ""
  return {
    strokeWidth: number(data.strokeWidth, 8),
    strokeColor: cssColor(data.strokeColor) ?? user,
    strokeAlpha: number(data.strokeAlpha, 1),
    fillOn: data.fillType != null ? data.fillType !== fillTypes().NONE : !!texture,
    fillColor: cssColor(data.fillColor) ?? user,
    fillAlpha: number(data.fillAlpha, 0.5),
    texture,
    text: typeof data.text === "string" ? data.text : "",
    fontFamily: data.fontFamily || CONFIG.defaultFontFamily || "Signika",
    fontSize: number(data.fontSize, 48),
    textColor: cssColor(data.textColor) ?? "#ffffff",
    textAlpha: number(data.textAlpha, 1),
  }
}

// What the fill is, going by what is set: a texture makes it a pattern, only a color makes it solid, and with neither it is off
export function fillMode(state) {
  const types = fillTypes()
  return state.texture ? types.PATTERN : state.fillOn ? types.SOLID : types.NONE
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

// The update of a drawing (or the saved defaults) for the settings that changed
export function updateFor(keys, state) {
  const update = {}
  for (const key of keys) {
    switch (key) {
      case "strokeWidth": update.strokeWidth = Math.round(clamp(state.strokeWidth, 0, STROKE_WIDTH_MAX)); break
      case "fontSize": update.fontSize = Math.round(clamp(state.fontSize, FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max)); break
      case "strokeAlpha": case "fillAlpha": case "textAlpha": update[key] = clamp(state[key], 0, 1); break
      case "texture": update.texture = state.texture || null; break
      case "fillOn": break   // only through the mode, below
      default: update[key] = state[key]
    }
  }
  if (["fillOn", "fillColor", "texture"].some(key => keys.has(key))) update.fillType = fillMode(state)
  return update
}

export function fontChoices() {
  const FontConfig = foundry.applications?.settings?.menus?.FontConfig
  const choices = FontConfig?.getAvailableFontChoices?.()
  if (choices && Object.keys(choices).length > 0) return choices
  return Object.fromEntries(Object.keys(CONFIG.fontDefinitions ?? {}).map(family => [family, family]))
}

// Where the defaults for new drawings are saved: a client setting of Foundry (13: defaultDrawingConfig, 14: drawingPalette)
function defaultsKey() {
  const layer = canvas.drawings?.constructor
  return game.release.generation >= 14
    ? layer?.paletteClass?.SETTING_KEY ?? "drawingPalette"
    : layer?.DEFAULT_CONFIG_SETTING ?? "defaultDrawingConfig"
}

export function readDrawingDefaults() {
  const key = defaultsKey()
  let stored
  try {
    stored = game.settings.get("core", key)
  } catch (e) {
    try {
      stored = JSON.parse(game.settings.storage.get("client").getItem(`core.${key}`))
    } catch (e2) {
      stored = null
    }
  }
  return stored && typeof stored === "object" ? foundry.utils.deepClone(stored) : {}
}

export async function writeDrawingDefaults(update) {
  const key = defaultsKey()
  const merged = {...readDrawingDefaults(), ...update}
  try {
    await game.settings.set("core", key, merged)
  } catch (e) {
    game.settings.storage.get("client").setItem(`core.${key}`, JSON.stringify(merged))
  }
}

// The file picker of Foundry, for the texture of a fill
export function pickTexture(current, callback) {
  const FilePicker = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker
  new FilePicker({type: "imagevideo", current, callback}).browse()
}
