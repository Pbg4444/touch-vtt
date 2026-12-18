import {MODULE_NAME} from "/scripts/ModuleConstants.js"

// libWrapper is a required module (see module.json), so Foundry loads it before this one and its global is there

export function wrapMethod(method, wrapper, mode = "WRAPPER") {
  return globalThis.libWrapper.register(MODULE_NAME, method, wrapper, mode)
}

export function injectMethodCondition(method, predicate) {
  return globalThis.libWrapper.register(
    MODULE_NAME,
    method,
    (next, ...args) => {
      if (predicate(...args)) {
        return next(...args)
      }
    },
    "MIXED",
  )
}
