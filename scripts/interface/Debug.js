import {getSetting, CORE_FUNCTIONALITY, DEBUG_MODE_SETTING} from "/scripts/settings/TouchSettings.js"

// Debug mode sends what the module decides to the developer console. (Nothing is logged before "ready": the settings are not there yet)
export function debugLog(message) {
  if (globalThis.game?.ready && getSetting(CORE_FUNCTIONALITY) && getSetting(DEBUG_MODE_SETTING)) {
    console.log(`${MODULE_DISPLAY_NAME}: ${message}`)
  }
}
