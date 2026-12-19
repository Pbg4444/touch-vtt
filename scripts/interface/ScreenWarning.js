import {wrapMethod} from "/scripts/foundry/LibWrapper.js"

// Hides Foundry's warning that the window or screen is too small (or zoomed in too far): a tablet is smaller than Foundry asks for
export function installSmallScreenWarningFilter() {
  wrapMethod(
    "foundry.applications.ui.Notifications.prototype.notify",
    function (callOriginal, message, type, options, ...rest) {
      if (type === "error" && String(message).startsWith("ERROR.RESOLUTION.")) return 0
      return callOriginal(message, type, options, ...rest)
    },
    "MIXED",
  )
}
