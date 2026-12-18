import {wrapMethod} from "/scripts/foundry/LibWrapper.js"
import {getSetting, HIDE_SMALL_SCREEN_WARNING} from "/scripts/settings/TouchSettings.js"

// Hides Foundry's Window is too small warning
export function installSmallScreenWarningFilter() {
  wrapMethod(
    "foundry.applications.ui.Notifications.prototype.notify",
    function (callOriginal, message, type, options, ...rest) {
      if (type === "error" && options?.permanent && getSetting(HIDE_SMALL_SCREEN_WARNING)) return 0
      return callOriginal(message, type, options, ...rest)
    },
    "MIXED",
  )
}
