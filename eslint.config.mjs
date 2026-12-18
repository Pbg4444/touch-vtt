// Foundry's and the browser's globals that the module uses (it is a browser script and Foundry hands it these)
const globals = Object.fromEntries(
  [
    "game", "canvas", "ui", "CONFIG", "CONST", "foundry", "Hooks", "PIXI", "$", "jQuery", "libWrapper",
    // Put in by the build, from module.json (see automation/webpack.config.js)
    "MODULE_NAME", "MODULE_DISPLAY_NAME", "BUILD_VERSION",
    "window", "document", "navigator", "console", "localStorage", "performance", "requestAnimationFrame", "cancelAnimationFrame",
    "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "globalThis", "CSS", "getComputedStyle", "CSSStyleRule", "CSSMediaRule",
    "Event", "KeyboardEvent", "MouseEvent", "PointerEvent", "WheelEvent", "TouchEvent", "Touch", "CustomEvent", "DragEvent", "DataTransfer",
    "HTMLElement", "Element", "Node", "MutationObserver", "ResizeObserver", "DOMRect", "Image", "URL", "fetch", "FormData", "Handlebars",
    "foundryApp",
  ].map(name => [name, "readonly"]),
)

export default [
  {ignores: ["dist/**", "node_modules/**", "scripts/input/DragDropTouch.js"]},
  {
    files: ["scripts/**/*.js"],
    languageOptions: {ecmaVersion: 2023, sourceType: "module", globals},
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["warn", {args: "none", caughtErrors: "none"}],
      "no-unreachable": "warn",
      "no-dupe-keys": "warn",
      "no-duplicate-imports": "warn",
      "no-redeclare": "warn",
      "no-const-assign": "error",
      "prefer-const": "warn",
      "eqeqeq": ["warn", "always", {null: "ignore"}],
      // Imports are from the root of the project ("/scripts/..."), never relative
      "no-restricted-imports": ["error", {patterns: [{group: ["./*", "../*"], message: "Import with a path from the root: /scripts/..."}]}],
    },
  },
]
