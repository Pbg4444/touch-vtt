import {wrapMethod} from "../utils/Injection.js"
import {getSetting, CORE_FUNCTIONALITY, HIDE_SMALL_SCREEN_WARNING} from "../config/TouchSettings.js"

// How Foundry's warning that the window is too small starts (in English). Its key is looked up from this, because it is sent as
// that key (to translate), or as the text in the language of the user, with the sizes in it.
const ENGLISH_START = "Foundry Virtual Tabletop requires a usable window dimensions"

function flatten(object, prefix = "", result = {}) {
  for (const [key, value] of Object.entries(object ?? {})) {
    if (value && typeof value === "object") flatten(value, `${prefix}${key}.`, result)
    else result[prefix + key] = value
  }
  return result
}

let keys = null
function warningKeys(i18n) {
  if (keys) return keys
  keys = new Set()
  // The English texts are in the translations, or in the fallback if the user has another language
  for (const source of [i18n?._fallback, i18n?.translations]) {
    for (const [key, text] of Object.entries(flatten(source))) if (typeof text === "string" && text.startsWith(ENGLISH_START)) keys.add(key)
  }
  return keys
}

export function isSmallScreenWarning(message, i18n) {
  if (typeof message !== "string") return false
  if (message.startsWith(ENGLISH_START)) return true
  for (const key of warningKeys(i18n)) {
    if (message === key) return true
    const text = i18n.localize(key)
    const start = text.split("{")[0].trim()   // the text has places for the sizes in it
    if (text !== key && start.length > 8 && message.startsWith(start)) return true
  }
  return false
}

export function installSmallScreenWarningFilter() {
  const notifications = game.release.generation >= 13 ? "foundry.applications.ui.Notifications" : "Notifications"
  try {
    wrapMethod(`${notifications}.prototype.notify`, function(callOriginal, message, ...args) {
      if (getSetting(CORE_FUNCTIONALITY) && getSetting(HIDE_SMALL_SCREEN_WARNING) && isSmallScreenWarning(message, game.i18n)) return 0
      return callOriginal(message, ...args)
    }, "MIXED")
  } catch (e) {
    console.warn("TouchVTT: the small screen warning can't be hidden here", e)
  }
}
