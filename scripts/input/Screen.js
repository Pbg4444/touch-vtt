class Screen {
  get center() {
    return {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    }
  }

  get size() {
    return {
      x: window.innerWidth,
      y: window.innerHeight,
    }
  }
}

export default new Screen()
