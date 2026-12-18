import FoundryCanvas from "/scripts/foundry/Canvas.js"
import Vectors from "/scripts/input/Vectors.js"
import {idOf} from "/scripts/input/EventUtils.js"

let touchCounter = 0

class Touch {
  constructor(event, touch) {
    this.id = idOf(event)
    this.order = ++touchCounter // Landing order. Pointer ids don't tell us which finger came first (they can be reused)
    this.start = Object.freeze({x: touch.clientX, y: touch.clientY})
    this.last = this.start
    this.current = this.last
    this.clientX = touch.clientX
    this.clientY = touch.clientY
    this.screenX = touch.screenX
    this.screenY = touch.screenY
    this.target = event.target
    this.latestEvent = event

    if (canvas.app) {
      this.world = FoundryCanvas.screenToWorld(this.current) // Position in the world where the user touched
    }
    this.maxDisplacement = 0 // Farthest this finger has ever been from where it landed (a drag that passed a distance stays passed)
  }

  // How far the finger is from where it landed right now
  get displacement() {
    return Vectors.distance(this.start, this.current)
  }

  get identifier() {
    return this.id
  }

  update(event, touch) {
    this.latestEvent = event
    this.last = this.current
    this.current = Object.freeze({x: touch.clientX, y: touch.clientY})
    this.maxDisplacement = Math.max(this.maxDisplacement, this.displacement)
  }
}

export default Touch
