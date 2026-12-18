import FoundryCanvas from "/scripts/foundry/Canvas.js"
import {injectMethodCondition, wrapMethod} from "/scripts/foundry/LibWrapper.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"
import {getSetting, TEMPLATE_ROTATE_STEP} from "/scripts/settings/TouchSettings.js"
import {
  usesRegions,
  templateLayer,
  templateLayerPath,
  templatePlaceablePath,
  isPlacementPreview,
  regionOrigin,
  canRotateTemplate,
} from "/scripts/templates/Templates.js"
import {applyButtonScale} from "/scripts/interface/UiScale.js"

class TouchMeasuredTemplateHud extends foundry.appv1.api.Application {
  constructor({touchPointerEventsManager, templateManager}) {
    super()

    this._touchPointerEventsManager = touchPointerEventsManager
    this._templateManager = templateManager
    this._worldPosition = null
    this._screenPosition = {}
    this._currentTemplate = null
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "touch-measured-template-hud",
      template: `/modules/${MODULE_NAME}/templates/measured-template-hud.hbs`,
      popOut: false,
    })
  }

  getData(...args) {
    const data = super.getData(...args)
    data.id = this.options.id
    data.top = this._screenPosition.top
    data.left = this._screenPosition.left
    data.offsetX = this.calcOffsetX()
    data.showRotate = canRotateTemplate(this._currentTemplate)
    return data
  }

  activateListeners(html) {
    html.find(".rotate").on("pointerdown", () => {
      if (usesRegions()) {
        this._templateManager.rotatePlacementPreview()
      } else {
        this._currentTemplate.document.updateSource({
          direction: this._currentTemplate.document.direction + getSetting(TEMPLATE_ROTATE_STEP),
        })
        this._currentTemplate.refresh()
      }
    })

    // Confirmed with a click of the mouse where the template is
    html.find(".confirm").on("pointerdown", () => {
      this._templateManager.toggleMeasuredTemplateTouchManagementListeners(false)
      this._templateManager._touchMode = false
      for (const type of ["pointerdown", "pointerup"]) {
        canvas.app.view.dispatchEvent(
          new PointerEvent(type, {
            pointerType: "mouse",
            isPrimary: true,
            clientX: this._screenPosition.left,
            clientY: this._screenPosition.top,
            button: 0,
            buttons: 1,
          }),
        )
      }
      canvas.hud.touchMeasuredTemplate.clear()
    })

    html.find(".cancel").on("pointerdown", () => {
      this._templateManager.toggleMeasuredTemplateTouchManagementListeners(false)
      this._templateManager._touchMode = false
      canvas.app.view.dispatchEvent(
        new MouseEvent("contextmenu", {
          clientX: 0,
          clientY: 0,
          bubbles: true,
          cancelable: true,
          view: window,
          button: 2,
        }),
      )
      canvas.hud.touchMeasuredTemplate.clear()
    })
  }

  async show(template) {
    this._currentTemplate = template
    applyButtonScale() // (the buttons follow the zoom, if that is on)
    const worldPosition = usesRegions() ? regionOrigin(template) : {x: template.document.x, y: template.document.y}
    if (this._templateManager._touchMode) {
      this._worldPosition = worldPosition
      const screenPosition = FoundryCanvas.worldToScreen(worldPosition)
      this.setScreenPosition({
        left: screenPosition.x,
        top: screenPosition.y,
      })

      const states = this.constructor.RENDER_STATES
      await this.render(this._state <= states.NONE)

      this._touchPointerEventsManager.disableGestures()
    }
  }

  clear() {
    const states = this.constructor.RENDER_STATES
    if (this._state <= states.NONE) return
    this.element.hide()
    this._state = states.NONE

    this._touchPointerEventsManager.enableGestures()
  }

  setScreenPosition({top, left}) {
    this._screenPosition = {top, left}
  }

  // The buttons are to the right of the template that is being placed
  calcOffsetX() {
    return `${FoundryCanvas.worldToScreenLength(canvas.grid.size) * 0.75}px`
  }
}

export class MeasuredTemplateManager {
  constructor() {
    this._touchMode = false
  }

  initMeasuredTemplateHud(touchPointerEventsManager) {
    this._touchPointerEventsManager = touchPointerEventsManager
    if (canvas.hud.touchMeasuredTemplate == null) {
      canvas.hud.touchMeasuredTemplate = new TouchMeasuredTemplateHud({
        touchPointerEventsManager,
        templateManager: this,
      })

      // v13: the position of the template changes while it's moved around. v14: the preview region is redrawn
      wrapMethod(`${templatePlaceablePath()}.prototype._applyRenderFlags`, function (originalMethod, flags) {
        if (usesRegions()) {
          const result = originalMethod.call(this, flags)
          if (this.isPreview && isPlacementPreview(this)) canvas.hud.touchMeasuredTemplate.show(this)
          return result
        }
        if (flags.refreshPosition) {
          canvas.hud.touchMeasuredTemplate.show(this)
        }
        return originalMethod.call(this, flags)
      })
    }
  }

  // While a pre-made template is placed with a finger, the touches on the canvas only move it (until it is confirmed with a button).
  // The mouse places it as usual.
  touchEventReplacer(evt) {
    const real = evt.isTrusted || evt.touchvttTrusted
    if (real) {
      this._touchMode =
        evt instanceof TouchEvent || (evt instanceof PointerEvent && (["touch", "pen"].includes(evt.pointerType) || !!evt.touchvttTrusted))
      if (!this._touchMode) return this.toggleMeasuredTemplateTouchManagementListeners(false)
    }
    if (this._touchMode && real && evt.target.tagName === "CANVAS") {
      evt.preventDefault()
      evt.stopImmediatePropagation()
      if (evt instanceof PointerEvent) dispatchModifiedEvent(evt, "pointermove", {trusted: false, button: -1, buttons: 0})
    }
  }

  toggleMeasuredTemplateTouchManagementListeners(activate = true) {
    this._listenersActive = activate
  }

  // Called from window listeners that touch-vtt.js registers before PIXI's own (PIXI's pointerup on the window would confirm the template)
  handleEarlyEvent(evt) {
    if (!this._listenersActive) return
    // (The real touches become our own copies first, see CanvasTouchPointerEventsManager: those are what is replaced)
    const touchOriginal =
      evt.isTrusted && (evt instanceof TouchEvent || (evt instanceof PointerEvent && ["touch", "pen"].includes(evt.pointerType)))
    if (!touchOriginal) this.touchEventReplacer(evt)
  }

  onTemplatePreviewCreated(template) {
    // v14: the preview is added to the layer a moment before RegionLayer#placeRegion says what kind of preview it is
    if (usesRegions()) {
      setTimeout(() => this._checkPreview(template), 0)
    } else {
      this._checkPreview(template)
    }
  }

  // The previews are gone (placed, cancelled, dismissed...): touch placement is over
  onTemplatePreviewRemoved() {
    if (templateLayer().preview.children.length > 0) return
    if (this._listenersActive || this._touchMode) {
      this.toggleMeasuredTemplateTouchManagementListeners(false)
      this._touchMode = false
      canvas.hud.touchMeasuredTemplate.clear()
    }
  }

  _checkPreview(template) {
    if (this.isPremade(template)) this.toggleMeasuredTemplateTouchManagementListeners(true)
  }

  initMeasuredTemplateManagement() {
    const shouldIgnoreEvent = () => !this._touchMode
    injectMethodCondition(`${templateLayerPath()}.prototype._onDragLeftStart`, shouldIgnoreEvent)
    injectMethodCondition(`${templateLayerPath()}.prototype._onDragLeftMove`, shouldIgnoreEvent)
    injectMethodCondition(`${templateLayerPath()}.prototype._onDragLeftDrop`, shouldIgnoreEvent)
    injectMethodCondition(`${templateLayerPath()}.prototype._onDragLeftCancel`, shouldIgnoreEvent)
  }

  isPremade(template) {
    if (usesRegions()) {
      // v14: pre-made templates are placed with RegionLayer#placeRegion, which makes a preview of its own kind. A region that is
      // dragged out by hand, or a placed one that is moved, is a different kind of preview and gets no buttons.
      if (canvas.regions._placementContext?.preview === template) return true
      if (!isPlacementPreview(template)) return false
      // (Not enough to be of that kind: a finger that is on the canvas right now is drawing this one by hand)
      return this._touchPointerEventsManager.touchIds.length === 0
    }
    // Without an id: pre-made, dragged out by hand (half a square at first), or a moved one. Pre-made is bigger than a square, or comes
    // while no finger is on the canvas.
    const gridSize = canvas.grid.distance
    const fingerOnCanvas = this._touchPointerEventsManager.touchIds.length > 0
    return !template.id && (template.document.distance > gridSize || !fingerOnCanvas)
  }

  // v14 only: turns the region that is being placed. Foundry does that with the mouse wheel: RegionLayer#_onMouseWheel reads the direction
  // from `delta` and the step from `shiftKey` (5 degrees, 15 with shift; a quarter or a sixth of a turn for a grid shape), so it is called
  // with just that: a WheelEvent has no `delta`. A rotate step above 5 in the settings is the step with shift.
  rotatePlacementPreview() {
    if (!canvas.regions._placementContext) return
    canvas.regions._onMouseWheel({
      delta: 1,
      shiftKey: getSetting(TEMPLATE_ROTATE_STEP) > 5,
      preventDefault() {},
      stopPropagation() {},
    })
  }
}
