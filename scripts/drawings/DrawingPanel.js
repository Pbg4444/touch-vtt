import {palette, touchPalette} from "/scripts/settings/PaletteColors.js"
import {wireRange} from "/scripts/settings/GmSettingsMenu.js"
import {fillMode, fontChoices, pickTexture, STROKE_WIDTH_MAX, FONT_SIZE_RANGE} from "/scripts/drawings/Drawings.js"

const SECTIONS_KEY = "touch-vtt.drawingSections"
const DEFAULT_SECTIONS = {line: true, fill: false, text: false} // only the line is open until the player opens more
const CHANGE_WAIT = 180 // ms: a slider that is being dragged is applied now and then, not on every pixel

// What a browser remembers of which sections are open
function readSections() {
  try {
    return {
      ...DEFAULT_SECTIONS,
      ...JSON.parse(localStorage.getItem(SECTIONS_KEY) ?? "{}"),
    }
  } catch (e) {
    return {...DEFAULT_SECTIONS}
  }
}

function writeSections(sections) {
  try {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify(sections))
  } catch (e) {
    // the browser doesn't want to remember: the sections start as usual next time
  }
}

const escape = text => foundry.utils.escapeHTML(String(text))

const rangeRow = (label, key, min, max, step) => `
  <div class="dp-row" data-key="${key}">
    <label>${label}</label>
    <div class="touch-vtt-range">
      <input type="range" min="${min}" max="${max}" step="${step}" value="${min}">
      <input type="number" step="any" value="${min}" data-lowest="${min}">
    </div>
  </div>`

// The 16 colors of the palette or, if the touch friendly palette is off, the color picker of the browser
const swatchRow = (label, key, withNone = false) => {
  const none = withNone ? `<div class="swatch none" data-color="" title="No fill color"><i class="fas fa-ban"></i></div>` : ""
  const colors = touchPalette()
    ? palette()
        .map(color => `<div class="swatch" data-color="${color}" style="background:${color}"></div>`)
        .join("")
    : `<input type="color" class="dp-color">`
  return `
  <div class="dp-row" data-key="${key}">
    <label>${label}</label>
    <div class="dp-swatches${touchPalette() ? "" : " native"}">
      ${colors}
      ${none}
    </div>
  </div>`
}

/**
 * The settings of a drawing, as a panel that works with a finger: sections that open and close (and are remembered by the browser),
 * sliders that come with a number, and the 16 colors of the templates. The same panel is for the selected drawings and for the defaults of new ones.
 * Whoever opens it gets onChange(changedKeys, state) while the player changes things, and onClose().
 */
export default class DrawingPanel {
  constructor({title, state, onChange, onClose, framed = true}) {
    this.state = {...state}
    this._framed = framed // false: it is the content of a window, which has its own title and close button
    this._onChange = onChange
    this._onClose = onClose
    this._pending = new Set()
    this._timer = null
    this.element = this._build(title)
    this.setState(state)
  }

  _build(title) {
    const element = document.createElement("div")
    element.className = "touch-drawing-panel"
    const fonts = Object.entries(fontChoices())
      .map(([family, label]) => `<option value="${escape(family)}">${escape(label)}</option>`)
      .join("")
    element.innerHTML = `
      ${
        this._framed
          ? `<header>
        <span class="title">${escape(title)}</span>
        <button type="button" class="close" title="Close"><i class="fas fa-xmark"></i></button>
      </header>`
          : ""
      }
      <div class="body">
        <details data-section="line">
          <summary>Line</summary>
          ${rangeRow("Width", "strokeWidth", 0, STROKE_WIDTH_MAX, 1)}
          ${rangeRow("Opacity", "strokeAlpha", 0, 1, 0.05)}
          ${swatchRow("Color", "strokeColor")}
        </details>
        <details data-section="fill">
          <summary>Fill</summary>
          ${swatchRow("Color", "fillColor", true)}
          ${rangeRow("Opacity", "fillAlpha", 0, 1, 0.05)}
          <div class="dp-row" data-key="texture">
            <label>Texture</label>
            <div class="dp-texture">
              <input type="text" placeholder="No texture">
              <button type="button" class="browse" title="Choose a file"><i class="fas fa-file-import"></i></button>
              <button type="button" class="clear" title="No texture"><i class="fas fa-xmark"></i></button>
            </div>
          </div>
        </details>
        <details data-section="text">
          <summary>Text</summary>
          <div class="dp-row" data-key="text"><label>Text</label><input type="text"></div>
          <div class="dp-row" data-key="fontFamily"><label>Font</label><select>${fonts}</select></div>
          ${rangeRow("Size", "fontSize", FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max, 1)}
          ${swatchRow("Color", "textColor")}
          ${rangeRow("Opacity", "textAlpha", 0, 1, 0.05)}
        </details>
      </div>`

    // Sections: open or closed as the browser remembers
    const sections = readSections()
    element.querySelectorAll("details[data-section]").forEach(details => {
      details.open = !!sections[details.dataset.section]
      details.addEventListener("toggle", () => {
        const now = readSections()
        now[details.dataset.section] = details.open
        writeSections(now)
      })
    })

    element.classList.toggle("in-window", !this._framed)
    element.querySelector(".close")?.addEventListener("click", () => this._onClose?.())
    element.querySelectorAll(".touch-vtt-range").forEach(wrapper => wireRange(wrapper))
    element.querySelectorAll(".dp-row").forEach(row => this._wireRow(row))
    return element
  }

  _wireRow(row) {
    const key = row.dataset.key
    const wrapper = row.querySelector(".touch-vtt-range")
    if (wrapper) {
      const number = wrapper.querySelector('input[type="number"]')
      const read = () =>
        number.value !== "" && Number.isFinite(Number(number.value)) && this._set(key, Number(number.value), {typing: true})
      wrapper.addEventListener("input", read)
      wrapper.addEventListener("change", () => read() && this.flush())
    }
    row.querySelector("input.dp-color")?.addEventListener("change", event => {
      if (key === "fillColor") this._set("fillOn", true)
      this._set(key, event.target.value)
      this.flush()
    })
    row.querySelectorAll(".swatch").forEach(swatch =>
      swatch.addEventListener("click", () => {
        if (swatch.classList.contains("none")) {
          this._set("fillOn", false)
        } else {
          if (key === "fillColor") this._set("fillOn", true)
          this._set(key, swatch.dataset.color)
        }
        this.flush()
      }),
    )
    if (key === "texture") {
      const input = row.querySelector("input")
      input.addEventListener("input", () => this._set("texture", input.value.trim(), {typing: true}))
      input.addEventListener("change", () => this.flush())
      row.querySelector(".browse").addEventListener("click", () =>
        pickTexture(this.state.texture, path => {
          this._set("texture", path ?? "")
          this.flush()
        }),
      )
      row.querySelector(".clear").addEventListener("click", () => {
        this._set("texture", "")
        this.flush()
      })
    } else if (key === "text") {
      const input = row.querySelector("input")
      input.addEventListener("input", () => this._set("text", input.value, {typing: true}))
      input.addEventListener("change", () => this.flush())
    } else if (key === "fontFamily") {
      const select = row.querySelector("select")
      select.addEventListener("change", () => {
        this._set("fontFamily", select.value)
        this.flush()
      })
    }
  }

  // A change by the player: shown at once, applied in a moment. (What is typed is left as it is typed: the row isn't shown again.
  // A color that is tapped is shown, so that its outline is where the tap was.)
  _set(key, value, {typing = false} = {}) {
    this.state[key] = value
    this._pending.add(key)
    this.setState(this.state, {except: typing ? key : null})
    clearTimeout(this._timer)
    this._timer = setTimeout(() => this.flush(), CHANGE_WAIT)
    return true
  }

  flush() {
    clearTimeout(this._timer)
    if (this._pending.size === 0) return
    const keys = this._pending
    this._pending = new Set()
    this._onChange?.(keys, {...this.state})
  }

  /**
   * Shows these values. The setting that the player is changing right now (except) is left as it is typed.
   */
  setState(state, {except = null} = {}) {
    this.state = {...state}
    const root = this.element
    for (const row of root.querySelectorAll(".dp-row")) {
      const key = row.dataset.key
      if (key === except) continue
      const value = state[key]
      const wrapper = row.querySelector(".touch-vtt-range")
      if (wrapper) {
        wrapper.querySelector('input[type="range"]').value = value
        wrapper.querySelector('input[type="number"]').value = Math.round(value * 100) / 100
      }
      const current = String(value ?? "").toLowerCase()
      const picker = row.querySelector("input.dp-color")
      if (picker && /^#[0-9a-f]{6}$/.test(current)) picker.value = current
      row.querySelectorAll(".swatch").forEach(swatch => {
        const none = swatch.classList.contains("none")
        swatch.classList.toggle(
          "selected",
          none ? !state.fillOn : (key !== "fillColor" || state.fillOn) && swatch.dataset.color === current,
        )
      })
      if (key === "texture") row.querySelector("input").value = state.texture
      if (key === "text") row.querySelector("input").value = state.text
      if (key === "fontFamily") row.querySelector("select").value = state.fontFamily
    }
    // The fill is off (nothing is set), solid (a color) or a pattern (a texture): it follows from what is set
    const mode = fillMode(state)
    const types = CONST.DRAWING_FILL_TYPES ?? {NONE: 0, SOLID: 1, PATTERN: 2}
    root.querySelector('.dp-row[data-key="fillAlpha"]').classList.toggle("off", mode === types.NONE)
    root.querySelectorAll('.dp-row[data-key="fillAlpha"] input').forEach(input => {
      input.disabled = mode === types.NONE
    })
  }

  destroy() {
    clearTimeout(this._timer)
    this.flush()
    this.element.remove()
  }
}
