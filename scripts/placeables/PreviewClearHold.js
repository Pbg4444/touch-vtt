const SEND_WAIT = 250 // ms in which the update of a dropped placeable has to be sent, or the drop was refused
const MOVE_WAIT = 1500 // ms to wait for that update to come back

// With touch the drag preview is cleared when the finger lifts, and the placeable jumps back until its update has come back. This holds
// the clear back until then.
export default class PreviewClearHold {
  constructor() {
    this._clear = null
    this._timer = null
  }

  // (The clear is done by hand: the wrapper's callOriginal only lives while it runs)
  hold(layer) {
    this._clear = () => {
      layer.preview?.removeChildren().forEach(child => {
        child._onDragEnd?.()
        child.destroy({children: true})
      })
    }
    // No update sent in a moment: the drop was refused
    clearTimeout(this._timer)
    this._timer = setTimeout(() => this.release(), SEND_WAIT)
  }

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

  cancel() {
    clearTimeout(this._timer)
    this._clear = null
  }
}
