/**
 * The sensitivity of the pan and zoom gestures goes from 0 to 200 (percent).
 * Up to 100 it is about how far the fingers have to move before the gesture starts (100: right away).
 * Above 100 the gesture starts right away as well, and the movement of the fingers counts for more: 150 is 1.5 times as much.
 */

const NORMAL_SENSITIVITY = 100

// The part of the setting that is about starting the gesture
export const startSensitivity = sensitivity => Math.min(sensitivity, NORMAL_SENSITIVITY)

// How much more the movement counts for (1: as it is)
export const movementGain = sensitivity => Math.max(sensitivity, NORMAL_SENSITIVITY) / NORMAL_SENSITIVITY

// Where a finger counts as being, when it has moved from anchor to point and the movement counts gain times
export function amplifyPoint(anchor, point, gain) {
  if (gain === 1) return point
  return {
    x: anchor.x + (point.x - anchor.x) * gain,
    y: anchor.y + (point.y - anchor.y) * gain,
  }
}

// The scale of the canvas when the fingers have moved it from startScale to scale and the movement counts gain times
export function amplifyScale(startScale, scale, gain) {
  if (gain === 1) return scale
  return startScale * Math.pow(scale / startScale, gain)
}
