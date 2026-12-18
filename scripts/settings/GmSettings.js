/**
 * What the GM can set for all clients, kept apart from Foundry on purpose (it only works on plain data).
 *
 * The GM's choices live in one world setting: {[key]: {value, force}}. For every client setting:
 *  - without an entry, the module's own default applies;
 *  - an entry becomes the default of that setting (a client that has chosen something else keeps it);
 *  - an entry that is forced applies to everybody, whatever they chose.
 *
 * A definition describes one client setting: {key, type: "boolean" | "number" | "choice" | "colors", default, choices, range}
 * ("colors" is the 16 colors of the palettes: a list of #rrggbb)
 */

export const GM_SETTINGS = "gmSettings"

// The setting that lets the number settings go above the end of their slider (never below the start)
export const ALLOW_OUT_OF_RANGE = "allowOutOfRange"

// Stored along with the entries: it tells that the old per-setting overrides have been taken over (or never existed)
const GM_SETTINGS_VERSION = 1
export const withVersion = entries => ({
  ...entries,
  _version: GM_SETTINGS_VERSION,
})
export const needsMigration = stored => !stored || typeof stored !== "object" || stored._version === undefined

// A choice that is only on or off is shown as a tick box
function isToggle(definition) {
  return (
    definition.type === "choice" &&
    Object.keys(definition.choices ?? {})
      .sort()
      .join() === "off,on"
  )
}

// Turns what a form or an old setting gave us into a valid value of the definition: {valid, value}
function coerceValue(definition, raw, allowOutOfRange = false) {
  switch (definition.type) {
    case "boolean": {
      if (raw === true || raw === "true" || raw === "on") return {valid: true, value: true}
      if (raw === false || raw === "false" || raw === "off") return {valid: true, value: false}
      return {valid: false}
    }
    case "number": {
      if (raw === "" || raw === null || raw === undefined || typeof raw === "boolean") return {valid: false}
      const number = Number(raw)
      if (!Number.isFinite(number)) return {valid: false}
      // The number field may go below the start of the slider, down to definition.lowest (the slider stays at its start)
      const {min = -Infinity, max = Infinity} = definition.range ?? {}
      return {
        valid: true,
        value: Math.min(Math.max(number, definition.lowest ?? min), allowOutOfRange ? Infinity : max),
      }
    }
    case "colors": {
      let colors = raw
      if (typeof raw === "string") {
        try {
          colors = JSON.parse(raw)
        } catch {
          return {valid: false}
        }
      }
      if (!Array.isArray(colors) || colors.length !== 16 || !colors.every(color => /^#[0-9a-f]{6}$/i.test(color))) return {valid: false}
      return {valid: true, value: colors.map(color => color.toLowerCase())}
    }
    case "choice": {
      const text = typeof raw === "boolean" ? (raw ? "on" : "off") : String(raw)
      return Object.hasOwn(definition.choices ?? {}, text) ? {valid: true, value: text} : {valid: false}
    }
  }
  return {valid: false}
}

// What was stored, cleaned up: unknown settings and values that are not valid any more are dropped
export function sanitizeEntries(definitions, raw) {
  const entries = {}
  if (!raw || typeof raw !== "object") return entries
  const allow = raw[ALLOW_OUT_OF_RANGE]?.value === true
  for (const definition of definitions) {
    const entry = raw[definition.key]
    if (!entry || typeof entry !== "object") continue
    const {valid, value} = coerceValue(definition, entry.value, allow)
    if (valid) entries[definition.key] = {value, force: entry.force === true}
  }
  return entries
}

// The rows of the GM's panel
export function buildRows(definitions, entries) {
  return definitions.map(definition => {
    const entry = entries[definition.key]
    const value = entry ? entry.value : definition.default
    const toggle = isToggle(definition)
    return {
      key: definition.key,
      label: definition.name,
      hint: definition.hint,
      valueName: `value.${definition.key}`,
      isToggle: toggle,
      isBoolean: definition.type === "boolean",
      isNumber: definition.type === "number",
      isAdvanced: definition.advanced === true,
      isChoice: definition.type === "choice" && !toggle,
      isColors: definition.type === "colors",
      colorsJson: definition.type === "colors" ? JSON.stringify(value) : "",
      checked: toggle ? value === "on" : value === true,
      value,
      hasRange: !!definition.range,
      hasLowest: definition.type === "number" && (definition.lowest ?? definition.range?.min) !== undefined,
      lowest: definition.lowest ?? definition.range?.min,
      min: definition.range?.min,
      max: definition.range?.max,
      step: definition.range?.step,
      choices: Object.entries(definition.choices ?? {}).map(([choice, label]) => ({
        value: choice,
        label,
        selected: choice === String(value),
      })),
      force: entry?.force === true,
    }
  })
}

// The value of every setting in the (expanded) data of a panel: {value: {key: ...}}. What isn't valid is the default.
// Tick boxes that are not ticked are missing from the data, or false.
function readFormValues(definitions, data) {
  const asBoolean = raw => raw === true || raw === "true" || raw === "on"
  const allowKey = definitions.some(definition => definition.key === ALLOW_OUT_OF_RANGE)
  const allow = allowKey && asBoolean(data?.value?.[ALLOW_OUT_OF_RANGE])
  const values = {}
  for (const definition of definitions) {
    let raw = data?.value?.[definition.key]
    if (definition.type === "boolean" || isToggle(definition)) raw = asBoolean(raw)
    const {valid, value} = coerceValue(definition, raw, allow)
    values[definition.key] = valid ? value : definition.default
  }
  return values
}

// The entries to keep, from the (expanded) data of the GM's panel: {value: {key: ...}, force: {key: ...}}
export function parseForm(definitions, data) {
  const values = readFormValues(definitions, data)
  const entries = {}
  for (const definition of definitions) {
    const force = [true, "true", "on"].includes(data?.force?.[definition.key])
    // Nothing to remember if the GM has left the module's default alone
    if (force || JSON.stringify(values[definition.key]) !== JSON.stringify(definition.default))
      entries[definition.key] = {value: values[definition.key], force}
  }
  return entries
}

// Older versions kept a world setting "<key>_override" per setting, holding the forced value or "override_off".
// readOld(key) gives what was stored for one of them (undefined if nothing was).
export function migrateOverrides(definitions, readOld) {
  const entries = {}
  for (const definition of definitions) {
    let old
    try {
      old = readOld(definition.key + "_override")
    } catch {
      continue
    }
    if (old === undefined || old === null || old === "override_off") continue
    const {valid, value} = coerceValue(definition, old)
    if (valid) entries[definition.key] = {value, force: true}
  }
  return entries
}
