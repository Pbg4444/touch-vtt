// Dispatches a pointer event made from another one (a pointer event, or one of PIXI's events), as a mouse with the given buttons.
// The events that the module makes are marked touchvttTrusted (unless trusted is false), so that its listeners can tell them apart.
export function dispatchModifiedEvent(
  originalEvent,
  newEventType = originalEvent.type,
  {trusted = true, button = originalEvent.button, buttons = originalEvent.buttons} = {},
) {
  const pointerEvent = new PointerEvent(newEventType, {
    pointerId: originalEvent.pointerId,
    pointerType: "mouse",
    isPrimary: true,
    clientX: originalEvent.clientX,
    clientY: originalEvent.clientY,
    screenX: originalEvent.screenX,
    screenY: originalEvent.screenY,
    ctrlKey: originalEvent.ctrlKey,
    altKey: originalEvent.altKey,
    shiftKey: originalEvent.shiftKey,
    metaKey: originalEvent.metaKey,
    button,
    buttons,
    relatedTarget: originalEvent.relatedTarget ?? null,
    detail: 0,
    view: window,
    sourceCapabilities: originalEvent.sourceCapabilities,
    bubbles: true,
    cancelable: true,
    composed: true,
  })
  pointerEvent.touchvttTrusted = trusted
  const target = originalEvent.nativeEvent ? originalEvent.nativeEvent.target : originalEvent.target
  target.dispatchEvent(pointerEvent)
}

export function dispatchCopy(originalEvent) {
  const newEventObject = {}
  for (const key in originalEvent) {
    newEventObject[key] = originalEvent[key]
  }
  newEventObject.pointerType = "mouse"
  const newEvent = new originalEvent.constructor(originalEvent.type, newEventObject)
  newEvent.touchvttTrusted = true
  const target = originalEvent.nativeEvent ? originalEvent.nativeEvent.target : originalEvent.target

  target.dispatchEvent(newEvent)
}
