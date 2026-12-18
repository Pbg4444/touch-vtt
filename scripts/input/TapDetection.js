import {
  getSetting,
  CANVAS_RIGHT_CLICK,
  CANVAS_RIGHT_CLICK_TIMEOUT,
  CANVAS_PING,
  CANVAS_LONG_PRESS_TIMEOUT,
} from "/scripts/settings/TouchSettings.js"

// A finished touch is a tap, unless it was held long enough for a right click or a ping (whichever are on)
function tapTimeLimit() {
  const limits = []
  if (getSetting(CANVAS_RIGHT_CLICK)) limits.push(getSetting(CANVAS_RIGHT_CLICK_TIMEOUT))
  if (getSetting(CANVAS_PING)) limits.push(getSetting(CANVAS_LONG_PRESS_TIMEOUT))
  return limits.length > 0 ? Math.min(...limits) : Infinity
}

// `start` is {x, y, time} of the press, `end` the event of the release
export function isTap(start, end) {
  // (Foundry starts a drag when the pointer has moved this far on the screen: anything less is a click)
  const tapDistance = foundry.canvas.interaction.MouseInteractionManager.DEFAULT_DRAG_RESISTANCE_PX
  return Math.hypot(end.clientX - start.x, end.clientY - start.y) <= tapDistance && Date.now() - start.time < tapTimeLimit()
}
