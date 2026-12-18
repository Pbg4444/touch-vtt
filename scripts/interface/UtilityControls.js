import {getSetting, CORE_FUNCTIONALITY, UNDO_BUTTON} from "/scripts/settings/TouchSettings.js"

// Buttons at the bottom of the layers of the scene controls (the left toolbar): play/pause for the GM, and undo. Foundry has no such
// thing as a layer button that is only pressed (every one of them switches the layer), so they are made like Foundry's own, and put in
// whenever the controls are drawn. They have no data-action: Foundry leaves them alone.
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

// The pause button shows what a tap on it does
Hooks.on("pauseGame", () => {
  const pause = document.getElementById("touch-vtt-pause")
  if (!pause) return
  pause.classList.remove("fa-play", "fa-pause")
  pause.classList.add(game.paused ? "fa-play" : "fa-pause")
})

// Presses Ctrl+Z, like the keyboard does: Foundry's keybinding for undo. (Foundry ignores the keybindings while an input has the keyboard
// focus, and a tap doesn't always take it away from, say, the chat input)
function undo() {
  if (game.keyboard.hasFocus) document.activeElement.blur()
  const init = {key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true, view: window}
  document.body.dispatchEvent(new KeyboardEvent("keydown", init))
  document.body.dispatchEvent(new KeyboardEvent("keyup", init))
}

// Only while the module is on
Hooks.on("renderSceneControls", () => {
  if (getSetting(CORE_FUNCTIONALITY)) installUtilityControls()
})
