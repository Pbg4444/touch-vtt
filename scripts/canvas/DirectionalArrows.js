import {wrapMethod} from "/scripts/foundry/LibWrapper.js"
import {getSetting, DIRECTIONAL_ARROWS_ON, DIRECTIONAL_ARROWS_SETTING, TOKEN_DELETE_BUTTON} from "/scripts/settings/TouchSettings.js"

export function initDirectionalArrows() {
  if (tokenHudExists()) {
    const tokenHUDPath = "foundry.applications.hud.TokenHUD"
    wrapMethod(`${tokenHUDPath}.prototype._onRender`, function (originalMethod, html, ...args) {
      const superResult = originalMethod(html, ...args)
      if (areDirectionalArrowsEnabled() && !getActiveToken()?.document?.lockRotation) {
        injectArrowHtml(this.element)
      }
      if (getSetting(TOKEN_DELETE_BUTTON)) injectDeleteButton(this.element)
      return superResult
    })
  }
}

function injectArrowHtml(html) {
  const jQ = $(html)
  const leftColumn = jQ.find(".col.left")
  const middleColumn = jQ.find(".col.middle")
  const rightColumn = jQ.find(".col.right")

  addArrow(middleColumn, 0)
  addArrow(rightColumn, 45)
  addArrow(rightColumn, 90)
  addArrow(rightColumn, 135)
  addArrow(middleColumn, 180)
  addArrow(leftColumn, 225)
  addArrow(leftColumn, 270)
  addArrow(leftColumn, 315)
}

// A delete button: one of the buttons of the left column of the HUD, made like the others (so it has their size and their alignment)
function injectDeleteButton(html) {
  const token = getActiveToken()
  if (!token?.document?.canUserModify?.(game.user, "delete")) return
  const button = $(
    `<button type="button" class="control-icon token-delete-button" data-touch-vtt-action="delete" data-tooltip="Delete Token" aria-label="Delete Token">
      <i class="fa-solid fa-trash" inert></i>
    </button>`,
  )
  button.on("click", event => {
    event.preventDefault()
    event.stopPropagation()
    const target = getActiveToken()
    if (!target?.document?.canUserModify?.(game.user, "delete")) return
    canvas.hud.token.clear()
    target.document.delete()
  })
  // (the arrows that are added to the columns are positioned, so they don't take part in the order of the buttons)
  $(html).find(".col.left").append(button)
}

const ARROW_TITLES = {
  0: "Rotate Up",
  45: "Rotate Up-Right",
  90: "Rotate Right",
  135: "Rotate Down-Right",
  180: "Rotate Down",
  225: "Rotate Down-Left",
  270: "Rotate Left",
  315: "Rotate Up-Left",
}

function addArrow(parent, angle) {
  const title = ARROW_TITLES[angle]
  const arrow = $(
    `<button type="button" class="control-icon directional-arrow directional-arrow-${angle}" data-touch-vtt-action="rotate-${angle}" data-tooltip="${title}" aria-label="${title}">
      <i class="fa-solid fa-chevron-up" inert></i>
    </button>`,
  )
  arrow.on("click", event => {
    event.preventDefault()
    event.stopPropagation()
    const activeToken = getActiveToken()
    if (canControl(activeToken)) {
      activeToken.rotate((angle + 180) % 360)
    }
  })
  parent.prepend(arrow)
}

function tokenHudExists() {
  const tokenHud = foundry.applications.hud.TokenHUD
  return typeof tokenHud === "function" && typeof tokenHud.prototype === "object" && typeof tokenHud.prototype._onRender === "function"
}

function getActiveToken() {
  return canvas && canvas.hud && canvas.hud.token && canvas.hud.token.object
}

function areDirectionalArrowsEnabled() {
  return getSetting(DIRECTIONAL_ARROWS_SETTING) === DIRECTIONAL_ARROWS_ON
}

function canControl(token) {
  return token != null && typeof token._canDrag === "function" && token._canDrag()
}
