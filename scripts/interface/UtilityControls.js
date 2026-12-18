import {getSetting, CORE_FUNCTIONALITY, UNDO_BUTTON} from "/scripts/settings/TouchSettings.js"

// Play/pause (GM) and undo below the layers of the scene controls, put in whenever they are drawn. (No data-action: Foundry leaves them alone)
function installUtilityControls() {
  const menu = document.getElementById("scene-controls-layers")
  menu.querySelectorAll(".touch-vtt-control").forEach(item => item.remove())
  if (game.user.isGM)
    menu.append(button("touch-vtt-pause", pauseIcon(), "Play / Pause", () => game.togglePause(!game.paused, {broadcast: true})))
  if (getSetting(UNDO_BUTTON)) menu.append(button("touch-vtt-undo", "fa-solid fa-rotate-left", "Undo", undo))
}

function button(id, icon, title, action) {
  const item = document.createElement("li")
  item.className = "touch-vtt-control"
  item.innerHTML = `<button type="button" id="${id}" class="control ui-control layer icon ${icon}" data-tooltip aria-label="${title}"></button>`
  item.querySelector("button").addEventListener("click", action)
  return item
}

const pauseIcon = () => (game.paused ? "fa-solid fa-play" : "fa-solid fa-pause")

Hooks.on("pauseGame", () => {
  const pause = document.getElementById("touch-vtt-pause")
  if (!pause) return
  pause.classList.remove("fa-play", "fa-pause")
  pause.classList.add(game.paused ? "fa-play" : "fa-pause")
})

// Presses Ctrl+Z, Foundry's keybinding for undo (ignored while an input has the focus, which a tap doesn't always take away)
function undo() {
  if (game.keyboard.hasFocus) document.activeElement.blur()
  const init = {key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true, view: window}
  document.body.dispatchEvent(new KeyboardEvent("keydown", init))
  document.body.dispatchEvent(new KeyboardEvent("keyup", init))
}

Hooks.on("renderSceneControls", () => {
  if (getSetting(CORE_FUNCTIONALITY)) installUtilityControls()
})
