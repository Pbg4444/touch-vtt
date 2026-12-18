import Vectors from "/scripts/input/Vectors.js"

let touchCounter = 0

// A finger on the screen, from the pointerdown that put it there
class Touch {
  constructor(event) {
    this.id = event.pointerId
    this.order = ++touchCounter // Landing order. Pointer ids don't tell us which finger came first (they can be reused)
    this.start = Object.freeze({x: event.clientX, y: event.clientY})
    this.current = this.start
    this.target = event.target
    this.maxDisplacement = 0 // Farthest this finger has ever been from where it landed (a drag that passed a distance stays passed)
  }

  update(event) {
    this.current = Object.freeze({x: event.clientX, y: event.clientY})
    this.maxDisplacement = Math.max(this.maxDisplacement, Vectors.distance(this.start, this.current))
  }
}

export default Touch
