import {palette, savePalette} from "/scripts/settings/PaletteColors.js"
import {openPanelWindow} from "/scripts/drawings/DrawingHud.js"

let editorWindow = null

// The row of the settings window that opens the editor (a setting that the GM forces is shown with a star, and can't be changed)
export function createPaletteGroup({forced = false} = {}) {
  const group = document.createElement("div")
  group.className = "form-group touch-vtt-palette-group"
  group.innerHTML = `
    <label>Palette colors${forced ? " *" : ""}</label>
    <div class="form-fields">
      <button type="button" class="touch-vtt-palette-button" title="Change the colors"><i class="fas fa-palette"></i> <span>Configure</span></button>
    </div>
    <p class="hint">The 16 colors of the touch friendly color palette (the buttons of templates and drawings). Tap one to change it.</p>`
  const button = group.querySelector("button")
  button.disabled = forced
  button.addEventListener("click", event => openPaletteEditor(event.currentTarget))
  return group
}

// The 16 colors in a window of 4 by 4. A color is changed by the color picker of the browser, which its cell opens when it is tapped.
// By default it changes the player's own colors. The GM's panel gives the colors to start from and what to do with a change.
export async function openPaletteEditor(anchor, {startColors = null, onChange = savePalette, title = "Palette colors"} = {}) {
  if (editorWindow) return
  const colors = [...(startColors ?? palette())]
  const element = document.createElement("div")
  element.className = "touch-palette-editor"
  colors.forEach((color, index) => {
    const cell = document.createElement("label")
    cell.className = "cell"
    cell.title = "Change this color"
    cell.style.background = color
    cell.innerHTML = `<input type="color" value="${color}"><i class="fas fa-pencil"></i>`
    const input = cell.querySelector("input")
    input.addEventListener("input", () => {
      cell.style.background = input.value
    })
    input.addEventListener("change", () => {
      colors[index] = input.value
      cell.style.background = input.value
      onChange([...colors])
    })
    element.append(cell)
  })
  const panel = {element, destroy: () => element.remove()}
  editorWindow = await openPanelWindow({
    id: "touch-vtt-palette-editor",
    title,
    panel,
    anchor,
    onClosed: () => {
      panel.destroy()
      editorWindow = null
    },
  })
}
