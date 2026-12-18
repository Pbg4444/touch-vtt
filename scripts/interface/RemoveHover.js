// "Remove hover effects": the :hover of every stylesheet (also in @import, @layer, @media and nested rules, and of the sheets that come
// later) becomes :not(*), which never matches. The rest of a selector list keeps working.

const cleaned = new WeakSet()
let observer = null

function unhover(container) {
  for (const rule of container.cssRules ?? []) {
    if (rule.styleSheet)
      cleanSheet(rule.styleSheet) // @import (Foundry's own styles are made of them)
    else if (rule.selectorText?.includes(":hover")) rule.selectorText = rule.selectorText.replaceAll(":hover", ":not(*)")
    if (rule.cssRules) unhover(rule)
  }
}

function cleanSheet(sheet) {
  if (!sheet || cleaned.has(sheet)) return
  cleaned.add(sheet)
  try {
    unhover(sheet)
  } catch {
    // the rules of a sheet from another site can't be read
  }
}

function cleanNode(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return
  for (const element of [node, ...node.querySelectorAll("style, link")]) {
    if (!element.matches("style, link[rel~='stylesheet']")) continue
    if (element.sheet) cleanSheet(element.sheet)
    else element.addEventListener("load", () => cleanSheet(element.sheet), {once: true})
  }
}

// Called whenever a finger is used, does its work once
export function installHoverRemoval() {
  if (observer) return
  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) cleanSheet(sheet)
  observer = new MutationObserver(mutations => mutations.forEach(mutation => mutation.addedNodes.forEach(cleanNode)))
  observer.observe(document.documentElement, {childList: true, subtree: true})
}
