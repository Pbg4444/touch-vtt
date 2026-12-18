// The "Lock View" module can lock the zoom and the pan of a scene for players
const LOCK_VIEW_KEY = "LockView"

function isLocked(flag) {
  return !game.user.isGM && !!game.modules.get(LOCK_VIEW_KEY)?.active && !!canvas.scene.getFlag(LOCK_VIEW_KEY, flag)
}

class FoundryCanvas {
  pan({x, y}) {
    canvas.pan({x, y})
  }

  zoom(scale) {
    canvas.pan({scale})
  }

  get worldTransform() {
    return canvas.stage.transform.worldTransform
  }

  screenToWorld({x, y}) {
    return this.worldTransform.applyInverse({x, y})
  }

  worldToScreen({x, y}) {
    return this.worldTransform.apply({x, y})
  }

  // A point of the browser window (clientX, clientY) as a point of the canvas, in the coordinates that its pointer events have
  clientToCanvas(x, y) {
    const point = {x, y}
    canvas.app.renderer.events.mapPositionToPoint(point, x, y)
    return point
  }

  worldToScreenLength(length) {
    return this.worldTransform.apply({x: length, y: 0}).x - this.worldTransform.apply({x: 0, y: 0}).x
  }

  isZoomAllowed() {
    return !isLocked("lockZoom")
  }

  isPanAllowed() {
    return !isLocked("lockPan")
  }
}

export default new FoundryCanvas()
