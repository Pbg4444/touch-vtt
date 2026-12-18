import FoundryUser from "/scripts/foundry/User.js"
import FoundryModules from "/scripts/foundry/Modules.js"

const LOCK_VIEW_KEY = "LockView"

class FoundryCanvas {
  get raw() {
    return canvas
  }

  pan({x, y, zoom = this.raw.stage.scale.x}) {
    this.raw.pan({x, y, scale: zoom})
  }

  zoom(scale) {
    this.raw.pan({scale})
  }

  get worldTransform() {
    return this.raw.stage.transform.worldTransform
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
    this.raw.app.renderer.events.mapPositionToPoint(point, x, y)
    return point
  }

  worldToScreenLength(length) {
    return this.worldTransform.apply({x: length, y: 0}).x - this.worldTransform.apply({x: 0, y: 0}).x
  }

  get gridSize() {
    return this.raw.grid.size
  }

  isZoomAllowed() {
    if (FoundryUser.isGm) {
      return true
    }
    if (!FoundryModules.isActive(LOCK_VIEW_KEY)) {
      return true
    }
    return !this.raw.scene.getFlag(LOCK_VIEW_KEY, "lockZoom")
  }

  isPanAllowed() {
    if (FoundryUser.isGm) {
      return true
    }
    if (!FoundryModules.isActive(LOCK_VIEW_KEY)) {
      return true
    }
    return !this.raw.scene.getFlag(LOCK_VIEW_KEY, "lockPan")
  }

  get ruler() {
    const layer = canvas && canvas.controls
    return layer && layer.ruler
  }
}

export default new FoundryCanvas()
