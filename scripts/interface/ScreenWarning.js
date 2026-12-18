import {wrapMethod} from "/scripts/foundry/LibWrapper.js"
import {getSetting, CORE_FUNCTIONALITY, HIDE_SMALL_SCREEN_WARNING} from "/scripts/settings/TouchSettings.js"

// Hides Foundry's Window is too small warning
const MIN_WIDTH = 1024
const MIN_HEIGHT = 700

export function installSmallScreenWarningFilter() {
  try {
    wrapMethod(
      "foundry.applications.ui.Notifications.prototype.notify",
      function (callOriginal, message, type, options, ...rest) {
        const small = window.innerWidth < MIN_WIDTH || window.innerHeight < MIN_HEIGHT
        if (type === "error" && options?.permanent && small && getSetting(CORE_FUNCTIONALITY) && getSetting(HIDE_SMALL_SCREEN_WARNING))
          return 0
        return callOriginal(message, type, options, ...rest)
      },
      "MIXED",
    )
  } catch (e) {
    console.warn("TouchVTT: the small screen warning can't be hidden here", e)
  }
}
