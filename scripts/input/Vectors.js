class Vectors {
  subtract(a, b) {
    return {
      x: a.x - b.x,
      y: a.y - b.y,
    }
  }

  distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
}

export default new Vectors()
