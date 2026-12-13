const SEND_WAIT = 250    // ms in which the update of a dropped placeable has to be sent, or the drop was refused
const MOVE_WAIT = 1500   // ms to wait for that update to come back

/**
 * With touch the drag preview is cleared as soon as the finger lifts, so the dragged placeable shows at its old place until the update
 * has come back (it looks like it jumps back for a moment). This holds the clear back until then.
 */
export default class PreviewClearHold {
  constructor() {
    this._clear = null
    this._timer = null
  }

  // Holds the clear of the preview of a layer (the clear is done by hand: the original's callOriginal only lives while the wrapper runs)
  hold(layer) {
    this._clear = () => {
      layer.preview?.removeChildren().forEach(child => {
        child._onDragEnd?.()
        child.destroy({children: true})
      })
    }
    // The update is sent a moment after the drop: if it isn't, the drop was refused and the preview can go
    clearTimeout(this._timer)
    this._timer = setTimeout(() => this.release(), SEND_WAIT)
  }

  // The update has been sent: it takes as long as it takes, up to a point
  moveSent() {
    if (!this._clear) return
    clearTimeout(this._timer)
    this._timer = setTimeout(() => this.release(), MOVE_WAIT)
  }

  updateArrived() {
    this.release()
  }

  release() {
    clearTimeout(this._timer)
    const clear = this._clear
    this._clear = null
    if (clear) clear()
  }

  // Nothing is held when the scene is left
  cancel() {
    clearTimeout(this._timer)
    this._clear = null
  }
}
