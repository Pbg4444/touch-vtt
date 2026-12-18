import {MODULE_NAME} from "/scripts/touch-vtt.js"
import {installUtilityControls} from "/scripts/interface/UtilityControls.js"
import {applyUiScale} from "/scripts/interface/UiScale.js"
import {
  GM_SETTINGS,
  ALLOW_OUT_OF_RANGE,
  sanitizeEntries,
  migrateOverrides,
  needsMigration,
  withVersion,
} from "/scripts/settings/GmSettings.js"
import {PALETTE_COLORS, TOUCH_COLOR_PALETTE, DEFAULT_PALETTE} from "/scripts/settings/PaletteColors.js"
import {createPaletteGroup} from "/scripts/settings/PaletteEditor.js"
import {
  createGmSettingsMenu,
  replaceRangePicker,
  recheckOnAllowChange,
  createAdvancedSection,
  followSearch,
} from "/scripts/settings/GmSettingsMenu.js"

export const CORE_FUNCTIONALITY = "core"

export const GESTURE_MODE_SETTING = "gestureMode"
export const GESTURE_MODE_OFF = "off"
export const GESTURE_MODE_COMBINED = "combined"
export const GESTURE_MODE_SPLIT = "split"

export const ZOOM_THRESHOLD_SETTING = "zoomThreshold"
export const PAN_THRESHOLD_SETTING = "panThreshold"

export const EASY_TARGET_SETTING = "easyTarget"
export const EASY_TARGET_OFF = "off"
export const EASY_TARGET_SINGLE = "single"
export const EASY_TARGET_MULTIPLE = "multiple"

export const DIRECTIONAL_ARROWS_SETTING = "directionalArrows"
export const DIRECTIONAL_ARROWS_OFF = "off"
export const DIRECTIONAL_ARROWS_ON = "on"
export const TOKEN_DELETE_BUTTON = "tokenDeleteButton"

export const TEMPLATE_BUTTONS = "templateButtons"
export const DRAWING_BUTTONS = "drawingButtons"
export const UI_ALWAYS_FOCUSED = "uiAlwaysFocused"
export const ZOOM_BUTTONS = "zoomButtons"

export const UNDO_BUTTON = "undoButton"
export const HIDE_SMALL_SCREEN_WARNING = "hideSmallScreenWarning"
export const UI_SCALE_SETTING = "uiScale"

export const REMOVE_HOVER_EFFECTS = "removeHover"
export const DISABLE_DBLCLICK = "disableDblclick"
export const DISABLE_DRAGDROP = "disableDragDrop"

// Advanced
export const CANVAS_RIGHT_CLICK = "canvasRightClick"
export const CANVAS_RIGHT_CLICK_TIMEOUT = "canvasRightClickTimeout"
export const CANVAS_PING = "canvasPing"
export const CANVAS_LONG_PRESS_TIMEOUT = "canvasLongPressTimeout"
export const DOUBLE_TAP_DISTANCE = "doubleTapDistance"
export const DRAG_PROTECT_DISTANCE = "dragProtectDistance"
export const TEMPLATE_BUTTONS_AT_EDGE = "templateButtonsAtEdge"
export const SELECT_WITH_ANY_TOOL = "selectWithAnyTool"
export const TEMPLATE_ROTATE_STEP = "templateRotateStep"
export const DEBUG_MODE_SETTING = "debugMode"
export const DEBUG_OVERLAY_SETTING = "debugOverlay"

// The number settings can only go above the end of their slider if that is allowed (the GM can force that too)
const sliderEnds = {}
// What a number can't go below: the start of its slider, or the lowest value that the setting names (a timer of 0 is right away)
const lowestValues = {}

// What the GM has chosen for all players (see GmSettings.js). Read once, and again whenever it changes.
let gmEntries = {}

function outOfRangeAllowed() {
  const entry = gmEntries[ALLOW_OUT_OF_RANGE]
  return (entry?.force ? entry.value : game.settings.get(MODULE_NAME, ALLOW_OUT_OF_RANGE)) === true
}

export function getSetting(settingName) {
  const entry = gmEntries[settingName]
  const value = entry?.force ? entry.value : game.settings.get(MODULE_NAME, settingName)
  const end = sliderEnds[settingName]
  if (end !== undefined && value > end && !outOfRangeAllowed()) return end
  const lowest = lowestValues[settingName]
  if (lowest !== undefined && value < lowest) return lowest
  return value
}

function isForced(settingName) {
  return gmEntries[settingName]?.force === true
}

// The client settings that the GM can set for everybody, in the order of the settings window: the main ones, then the advanced ones
function settingDefinitions() {
  return [
    {
      key: CORE_FUNCTIONALITY,
      type: "boolean",
      default: true,
      requiresReload: true,
      name: "Enable TouchVTT",
      hint: "Turns every TouchVTT feature off when disabled",
    },

    // Gestures
    {
      key: GESTURE_MODE_SETTING,
      type: "choice",
      default: GESTURE_MODE_COMBINED,
      name: "Zoom and pan gestures",
      hint: "How the canvas is zoomed and panned",
      choices: {
        [GESTURE_MODE_COMBINED]: "Two fingers zoom and pan",
        [GESTURE_MODE_SPLIT]: "Two fingers zoom, three fingers pan",
        [GESTURE_MODE_OFF]: "No gestures",
      },
    },
    {
      key: ZOOM_THRESHOLD_SETTING,
      type: "number",
      default: 100,
      range: {min: 0, max: 200, step: 10},
      name: "Zoom sensitivity",
      hint: "Higher starts the gesture sooner and, above 100, moves further. 0 turns it off",
    },
    {
      key: PAN_THRESHOLD_SETTING,
      type: "number",
      default: 100,
      range: {min: 0, max: 200, step: 10},
      name: "Pan sensitivity",
      hint: "Higher starts the gesture sooner and, above 100, moves further. 0 turns it off",
    },

    // Tokens
    {
      key: EASY_TARGET_SETTING,
      type: "choice",
      default: EASY_TARGET_SINGLE,
      name: "Tap to target",
      hint: "Tapping a token you don't own targets it",
      choices: {
        [EASY_TARGET_OFF]: "Off",
        [EASY_TARGET_SINGLE]: "One token",
        [EASY_TARGET_MULTIPLE]: "Several tokens",
      },
    },
    {
      key: DIRECTIONAL_ARROWS_SETTING,
      type: "choice",
      default: DIRECTIONAL_ARROWS_ON,
      name: "Rotation arrows",
      hint: "Arrow buttons in the token HUD that rotate the token",
      choices: {
        [DIRECTIONAL_ARROWS_ON]: "On",
        [DIRECTIONAL_ARROWS_OFF]: "Off",
      },
    },
    {
      key: TOKEN_DELETE_BUTTON,
      type: "boolean",
      default: true,
      name: "Token delete button",
      hint: "A delete button in the token HUD",
    },

    // Templates and drawings
    {
      key: TEMPLATE_BUTTONS,
      type: "boolean",
      default: true,
      name: "Template buttons",
      hint: "Rotate, color and delete buttons next to the selected template or region",
    },
    {
      key: DRAWING_BUTTONS,
      type: "boolean",
      default: true,
      name: "Drawing buttons",
      hint: "Settings and delete buttons next to the selected drawings",
    },
    {
      key: ZOOM_BUTTONS,
      type: "boolean",
      default: true,
      name: "Template and drawing buttons follow the zoom",
      hint: "Like the token HUD, their buttons grow and shrink with the zoom of the canvas",
    },

    // Interface
    {
      key: UNDO_BUTTON,
      type: "boolean",
      default: false,
      name: "Undo button",
      hint: "A button in the top left that does what Ctrl+Z does",
      onChange: () => installUtilityControls(),
    },
    {
      key: HIDE_SMALL_SCREEN_WARNING,
      type: "boolean",
      default: true,
      name: "Hide the small screen warning",
      hint: "Hides Foundry's warning that the window is too small",
    },
    {
      key: UI_SCALE_SETTING,
      type: "number",
      default: 1,
      range: {min: 1, max: 2.5, step: 0.1},
      onChange: () => applyUiScale(),
      name: "UI scale (experimental)",
      hint: "Scales TouchVTT's buttons and Foundry's interface (not its windows), for a big screen. Foundry may hide a sidebar that gets too big",
    },

    // Touch behavior
    {
      key: REMOVE_HOVER_EFFECTS,
      type: "boolean",
      default: false,
      requiresReload: true,
      name: "Remove hover effects",
      hint: "Turns off hover styles, and the tooltips that come up when a button is tapped",
    },
    {
      key: DISABLE_DBLCLICK,
      type: "boolean",
      default: false,
      requiresReload: true,
      name: "Disable double clicks",
      hint: "Ignores double clicks on the canvas",
    },
    {
      key: DISABLE_DRAGDROP,
      type: "boolean",
      default: false,
      requiresReload: true,
      name: "Disable touch drag and drop",
      hint: "Against items that are copied by accident",
    },

    // Advanced
    {
      key: TEMPLATE_BUTTONS_AT_EDGE,
      type: "boolean",
      default: false,
      advanced: true,
      name: "Template buttons at the area's edge",
      hint: "Off: next to where the template was tapped (its source in Foundry 13). On: at the edge of its area",
    },
    {
      key: UI_ALWAYS_FOCUSED,
      type: "boolean",
      default: false,
      advanced: true,
      clientOnly: false,
      requiresReload: true,
      name: "Keep the interface buttons focused",
      hint: "Makes the interface buttons always look as if the pointer was in their area.",
    },
    {
      key: SELECT_WITH_ANY_TOOL,
      type: "boolean",
      default: false,
      advanced: true,
      name: "Select canvas objects in drawing modes",
      hint: "A tap selects drawings, templates and regions while a drawing tool is active, not only in the select mode (Foundry only does that in the select mode)",
    },
    {
      key: TOUCH_COLOR_PALETTE,
      type: "boolean",
      default: true,
      advanced: true,
      name: "Touch friendly color palette",
      hint: "The color buttons of templates and drawings show 16 big colors. Off: the color picker of the browser",
    },
    {
      key: ALLOW_OUT_OF_RANGE,
      type: "boolean",
      default: false,
      advanced: true,
      name: "Allow values beyond the sliders",
      hint: "Number fields may go above the end of their slider (never below its start)",
    },
    {
      key: CANVAS_RIGHT_CLICK,
      type: "boolean",
      default: true,
      advanced: true,
      name: "Long touch right click",
      hint: "A long touch on the canvas sends a right click",
    },
    {
      key: CANVAS_RIGHT_CLICK_TIMEOUT,
      type: "number",
      default: 500,
      range: {min: 100, max: 2500, step: 100},
      lowest: 0,
      advanced: true,
      name: "Right click delay (ms)",
      hint: "How long the touch lasts until the right click. 0: right away",
    },
    {
      key: CANVAS_PING,
      type: "boolean",
      default: true,
      advanced: true,
      name: "Long touch ping",
      hint: "A longer touch on the canvas sends a ping",
    },
    {
      key: CANVAS_LONG_PRESS_TIMEOUT,
      type: "number",
      default: 1500,
      range: {min: 100, max: 2500, step: 100},
      lowest: 0,
      advanced: true,
      name: "Ping delay (ms)",
      hint: "How long the touch lasts until the ping. 0: right away",
    },
    {
      key: TEMPLATE_ROTATE_STEP,
      type: "number",
      default: 15,
      range: {min: 5, max: 90, step: 5},
      advanced: true,
      name: "Template rotation step (°)",
      hint: "How far a tap on the rotate button turns a template",
    },
    {
      key: DOUBLE_TAP_DISTANCE,
      type: "number",
      default: 50,
      range: {min: 0, max: 200, step: 5},
      advanced: true,
      name: "Double tap distance (px)",
      hint: "How far apart the two taps of a double tap can be",
    },
    {
      key: DRAG_PROTECT_DISTANCE,
      type: "number",
      default: 100,
      range: {min: 10, max: 500, step: 10},
      advanced: true,
      name: "Drag protection distance (px)",
      hint: "A finger that has dragged this far on the canvas ignores the other fingers",
    },
    {
      key: DEBUG_MODE_SETTING,
      type: "boolean",
      default: false,
      advanced: true,
      clientOnly: true,
      requiresReload: true,
      name: "Debug mode",
      hint: "Sends extra log messages to the developer console",
    },
    {
      key: DEBUG_OVERLAY_SETTING,
      type: "boolean",
      default: true,
      advanced: true,
      clientOnly: true,
      name: "Debug overlay",
      hint: "Also shows the log on the screen (needs debug mode)",
    },
  ]
}

// Older versions kept the forced value of each setting in a world setting of its own
function readOldOverride(key) {
  const stored = game.settings.storage.get("world")?.getSetting?.(`${MODULE_NAME}.${key}`)?.value
  if (typeof stored !== "string") return stored
  try {
    return JSON.parse(stored)
  } catch {
    return stored
  }
}

// Reads what the GM has chosen. Returns true if it comes from the old overrides, which still have to be taken over.
function loadGmEntries(definitions) {
  const stored = game.settings.get(MODULE_NAME, GM_SETTINGS)
  if (needsMigration(stored)) {
    gmEntries = migrateOverrides(definitions, readOldOverride)
    return Object.keys(gmEntries).length > 0
  }
  gmEntries = sanitizeEntries(definitions, stored)
  return false
}

// The 16 colors of the palettes are a setting that the GM can set and force too. They have no row in the settings window of a player (its
// editor is a button there, see PaletteEditor) and are kept in a setting of their own, so they are a definition of the GM's panel only.
const paletteDefinition = {
  key: PALETTE_COLORS,
  type: "colors",
  default: DEFAULT_PALETTE,
  advanced: true,
  name: "Palette colors",
  hint: "The 16 colors of the touch friendly color palette",
}

export function registerTouchSettings() {
  const definitions = settingDefinitions()
  // (the palette colors come right after the setting for the palette, as in the settings window of a player)
  const gmDefinitions = definitions
    .filter(definition => !definition.clientOnly)
    .flatMap(definition => (definition.key === TOUCH_COLOR_PALETTE ? [definition, paletteDefinition] : [definition]))
  for (const definition of definitions) {
    if (definition.type !== "number") continue
    sliderEnds[definition.key] = definition.range.max
    lowestValues[definition.key] = definition.lowest ?? definition.range.min
  }

  game.settings.register(MODULE_NAME, GM_SETTINGS, {
    scope: "world",
    config: false,
    type: Object,
    default: {},
    onChange: () => loadGmEntries(gmDefinitions),
  })
  const migrated = loadGmEntries(gmDefinitions)
  if (migrated) {
    // The GM's client takes the old overrides over for everybody (the others use them in the meantime, the same way)
    Hooks.once("ready", () => {
      if (game.user.isGM) game.settings.set(MODULE_NAME, GM_SETTINGS, withVersion(gmEntries))
    })
  }

  // Client settings. What the GM has chosen is their default, and applies to everybody if it is forced.
  for (const definition of definitions) {
    const options = {
      name: definition.name + (isForced(definition.key) ? " *" : ""),
      hint: definition.hint,
      scope: "client",
      config: true,
      type: {boolean: Boolean, number: Number, choice: String}[definition.type],
      default: gmEntries[definition.key] ? gmEntries[definition.key].value : definition.default,
    }
    if (definition.choices) options.choices = definition.choices
    // No range here: Foundry would hold the saved value to it, and our slider (see wireRange) takes what the range can't
    if (definition.requiresReload) options.requiresReload = true
    if (definition.onChange) options.onChange = definition.onChange
    game.settings.register(MODULE_NAME, definition.key, options)
  }

  // The 16 colors of the palettes, as the player has changed them (in the editor that is opened from the settings window)
  game.settings.register(MODULE_NAME, PALETTE_COLORS, {
    scope: "client",
    config: false,
    type: Object,
    default: {
      colors: gmEntries[PALETTE_COLORS] ? gmEntries[PALETTE_COLORS].value : DEFAULT_PALETTE,
    },
  })

  // The GM's panel
  game.settings.registerMenu(MODULE_NAME, "GmSettingsMenu", {
    name: "Settings for all players",
    label: "Configure",
    hint: "Set the defaults of these settings for all players, and force the ones that nobody should change.",
    icon: "fas fa-sliders",
    type: createGmSettingsMenu(gmDefinitions, () => gmEntries),
    restricted: true,
  })

  Hooks.once("ready", () => applyUiScale())

  Hooks.on("renderSettingsConfig", (settingsConfig, settingsElem) => {
    settingsElem = settingsElem.get?.(0) ?? settingsElem
    if (settingsElem.querySelector("details.touch-vtt-advanced")) return // already done (a partial render)
    const inputOf = definition => settingsElem.querySelector(`[name="${MODULE_NAME}.${definition.key}"]`)

    let paletteForcedGroup = null

    // The advanced settings go in a section of their own, at the end, that starts closed
    const groups = definitions
      .filter(definition => definition.advanced)
      .map(definition => inputOf(definition)?.closest(".form-group"))
      .filter(Boolean)
    let advanced = null
    if (groups.length) {
      advanced = createAdvancedSection("Advanced")
      groups[0].parentElement.append(advanced)
      advanced.append(...groups)
      // The editor of the colors of the palette, right below the setting for the palette
      const paletteToggle = inputOf({key: TOUCH_COLOR_PALETTE})?.closest(".form-group")
      if (paletteToggle) {
        const paletteGroup = createPaletteGroup({
          forced: isForced(PALETTE_COLORS),
        })
        paletteToggle.after(paletteGroup)
        groups.push(paletteGroup)
        paletteForcedGroup = isForced(PALETTE_COLORS) ? paletteGroup : null
      }
    }

    // The number fields take what their sliders can't (see wireRange)
    const allowBox = settingsElem.querySelector(`[name="${MODULE_NAME}.${ALLOW_OUT_OF_RANGE}"]`)
    const isAllowed = () => (allowBox ? allowBox.checked : outOfRangeAllowed())
    for (const definition of definitions) {
      if (definition.type === "number") replaceRangePicker(inputOf(definition), definition, isAllowed)
    }
    recheckOnAllowChange(allowBox, settingsElem)

    // Settings that are forced can't be changed: they are shown as they apply
    let forcedPresent = false
    for (const definition of definitions) {
      if (!isForced(definition.key)) continue
      const input = settingsElem.querySelector(`[name="${MODULE_NAME}.${definition.key}"]`)
      if (!input) continue
      const lock = el => {
        if (el.type === "checkbox") {
          el.classList.add("forced-input")
          el.addEventListener(
            "click",
            e => {
              e.preventDefault()
            },
            true,
          )
        } else {
          el.disabled = true
        }
      }
      lock(input)
      input
        .closest(".touch-vtt-range")
        ?.querySelectorAll("input")
        .forEach(part => {
          part.disabled = true
        })
      const value = gmEntries[definition.key].value
      if (input.type === "checkbox") input.checked = value === true
      else input.value = value
      input.dispatchEvent(new Event("input"))
    }
    let small = null
    if (paletteForcedGroup) forcedPresent = true
    if (forcedPresent) {
      small = document.createElement("small")
      small.innerHTML = "Settings marked * are forced by the GM and can't be changed."
      const target = settingsElem.querySelector(`[data-tab="${MODULE_NAME}"] h2`)
      if (target) {
        target.after(small)
      } else {
        settingsElem.querySelector(`section[data-tab="${MODULE_NAME}"]`)?.prepend(small)
      }
    }

    try {
      const forcedGroups = definitions
        .filter(definition => isForced(definition.key))
        .map(definition => inputOf(definition)?.closest(".form-group"))
        .filter(Boolean)
      if (paletteForcedGroup) forcedGroups.push(paletteForcedGroup)
      if (advanced) followSearch(settingsElem, advanced, groups, small, forcedGroups)
    } catch (e) {
      console.warn("TouchVTT: the advanced settings don't follow the search", e)
    }
  })
}
