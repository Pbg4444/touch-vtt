class Vectors {
  add(a, b) {
    return {
      x: a.x + b.x,
      y: a.y + b.y,
    }
  }

  subtract(a, b) {
    return {
      x: a.x - b.x,
      y: a.y - b.y,
    }
  }

  distance(a, b) {
    const diff = this.subtract(a, b)
    return this.length(diff)
  }

  length(vector) {
    return Math.sqrt((vector.x ** 2) + (vector.y ** 2))
  }

  abs(vector) {
    return {
      x: Math.abs(vector.x),
      y: Math.abs(vector.y),
    }
  }

  isEqual(a, b) {
    return a.x === b.x && a.y === b.y
  }
}

export default new Vectors()
