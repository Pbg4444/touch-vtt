// Used to dispatch an artificial PointerEvent based on an original one, with optional customized buttons and position offset
// Starting from v1.13 the original event is not prevented anymore, we only do this as additions where necessary to fix stuff

export function dispatchModifiedEvent(
  originalEvent,
  newEventType = originalEvent.type,
  {trusted = true, button = originalEvent.button, buttons = originalEvent.buttons} = {},
  offset = 0,
) {
  // ?? and not ||: a touch at coordinate 0 (left/top edge) is a valid position, and a PointerEvent has no touches at all
  const touch = originalEvent.touches?.[0]
  const mouseEventInitProperties = {
    clientX: (originalEvent.clientX ?? touch?.clientX) + offset,
    clientY: (originalEvent.clientY ?? touch?.clientY) + offset,
    screenX: (originalEvent.screenX ?? touch?.screenX) + offset,
    screenY: (originalEvent.screenY ?? touch?.screenY) + offset,
    ctrlKey: originalEvent.ctrlKey || false,
    altKey: originalEvent.altKey || false,
    shiftKey: originalEvent.shiftKey || false,
    metaKey: originalEvent.metaKey || false,
    button: button,
    buttons: buttons,
    relatedTarget: originalEvent.relatedTarget || null,
    region: originalEvent.region || null,
    detail: 0,
    view: window,
    sourceCapabilities: originalEvent.sourceCapabilities,
    bubbles: true,
    cancelable: true,
    composed: true,
  }

  const pointerEventInit = {
    pointerId: originalEvent.pointerId,
    pointerType: "mouse",
    isPrimary: true,
    ...mouseEventInitProperties,
  }

  var target = originalEvent.nativeEvent ? originalEvent.nativeEvent.target : originalEvent.target

  let pointerEvent
  if (newEventType.startsWith("mouse")) {
    pointerEvent = new MouseEvent(newEventType, mouseEventInitProperties)
  } else {
    pointerEvent = new PointerEvent(newEventType, pointerEventInit)
  }

  pointerEvent.touchvttTrusted = trusted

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
  var target = originalEvent.nativeEvent ? originalEvent.nativeEvent.target : originalEvent.target

  target.dispatchEvent(newEvent)
}
