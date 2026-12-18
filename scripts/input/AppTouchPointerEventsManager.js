import TouchPointerEventsManager from "/scripts/input/TouchPointerEventsManager.js"
import {dispatchModifiedEvent} from "/scripts/input/FakeTouchEvent.js"

// Scrolling, also with two fingers, is left to the browser (see the touch-action in WindowAppAdapter)
class AppTouchPointerEventsManager extends TouchPointerEventsManager {
  onStartMultiTouch(event) {
    dispatchModifiedEvent(event, "pointerup")
  }
}

export default AppTouchPointerEventsManager
