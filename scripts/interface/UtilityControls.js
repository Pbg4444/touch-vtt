import {getSetting, CORE_FUNCTIONALITY, UNDO_BUTTON} from "/scripts/settings/TouchSettings.js"

// Tools at the bottom of every group of the scene controls (the left toolbar): play/pause for the GM, and undo
const ORDER = 1000

export function installUtilityControls(controls) {
  for (const control of Object.values(controls)) {
    if (game.user.isGM) {
      control.tools.touchVttPause = {
        name: "touchVttPause",
        title: "Play / Pause",
        icon: game.paused ? "fa-solid fa-play" : "fa-solid fa-pause",
        order: ORDER,
        button: true,
        onChange: () => game.togglePause(!game.paused, {broadcast: true}),
      }
    }
    if (getSetting(UNDO_BUTTON)) {
      control.tools.touchVttUndo = {
        name: "touchVttUndo",
        title: "Undo",
        icon: "fa-solid fa-rotate-left",
        order: ORDER + 1,
        button: true,
        onChange: undo,
      }
    }
  }
}

// The pause button shows what a tap on it does
Hooks.on("pauseGame", () => {
  if (game.user.isGM && getSetting(CORE_FUNCTIONALITY)) ui.controls.render({reset: true})
})

// Presses Ctrl+Z, like the keyboard does: Foundry's keybinding for undo. (Foundry ignores the keybindings while an input has the keyboard
// focus, and a tap doesn't always take it away from, say, the chat input)
function undo() {
  if (game.keyboard.hasFocus) document.activeElement.blur()
  const init = {key: "z", code: "KeyZ", ctrlKey: true, bubbles: true, cancelable: true, view: window}
  document.body.dispatchEvent(new KeyboardEvent("keydown", init))
  document.body.dispatchEvent(new KeyboardEvent("keyup", init))
}
