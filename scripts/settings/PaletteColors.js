import {MODULE_NAME} from "/scripts/ModuleConstants.js"
import {getSetting} from "/scripts/settings/TouchSettings.js"

// The settings: the colors themselves are kept in a hidden one that the editor in the settings window changes
export const PALETTE_COLORS = "paletteColors"
export const TOUCH_COLOR_PALETTE = "touchColorPalette"

// The 16 basic colors
export const DEFAULT_PALETTE = [
  "#000000",
  "#c0c0c0",
  "#808080",
  "#ffffff",
  "#800000",
  "#ff0000",
  "#800080",
  "#ff00ff",
  "#008000",
  "#00ff00",
  "#808000",
  "#ffff00",
  "#000080",
  "#0000ff",
  "#008080",
  "#00ffff",
]

const HEX_COLOR = /^#[0-9a-f]{6}$/i

// The 16 colors that the palettes show: the player's own, where they have changed them
export function palette() {
  let stored = null
  try {
    // (What the GM has forced is the list itself, what the player has is {colors: list})
    const raw = getSetting(PALETTE_COLORS)
    stored = Array.isArray(raw) ? raw : raw?.colors
  } catch (e) {
    // not registered yet
  }
  return DEFAULT_PALETTE.map((color, index) => (HEX_COLOR.test(stored?.[index] ?? "") ? stored[index].toLowerCase() : color))
}

export function savePalette(colors) {
  return game.settings.set(MODULE_NAME, PALETTE_COLORS, {colors})
}

// Do the color buttons open the 16 colors? If not, they open the color picker of the browser
export function touchPalette() {
  try {
    return getSetting(TOUCH_COLOR_PALETTE) !== false
  } catch (e) {
    return true
  }
}
