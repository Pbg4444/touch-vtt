// Pan and zoom sensitivity, 0 to 200: up to 100 how soon the gesture starts, above that how much more the movement counts (150: 1.5x)

const NORMAL_SENSITIVITY = 100

export const startSensitivity = sensitivity => Math.min(sensitivity, NORMAL_SENSITIVITY)

export const movementGain = sensitivity => Math.max(sensitivity, NORMAL_SENSITIVITY) / NORMAL_SENSITIVITY

export function amplifyPoint(anchor, point, gain) {
  if (gain === 1) return point
  return {
    x: anchor.x + (point.x - anchor.x) * gain,
    y: anchor.y + (point.y - anchor.y) * gain,
  }
}

export function amplifyScale(startScale, scale, gain) {
  if (gain === 1) return scale
  return startScale * Math.pow(scale / startScale, gain)
}
