// The "Remove hover effects" setting: deletes the :hover rules of every stylesheet (after a tap the browser keeps an element hovered).
// Foundry's rules are not all at the top of a sheet: they are in @layer/@media/@supports blocks, nested in other rules (`button { &:hover {} }`)
// and in imported sheets (@import), so all of those are searched. A rule for several selectors keeps those that aren't about hovering.
// Sheets that arrive later (a window opened for the first time, a module) are cleaned when they do.

const cleaned = new WeakSet()
let observer = null

// A list of selectors split at its commas, but not the commas inside :is(...), [...] or "..."
function splitSelectors(text) {
  const parts = []
  let depth = 0
  let quote = null
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quote) {
      if (char === "\\") i++
      else if (char === quote) quote = null
    } else if (char === '"' || char === "'") quote = char
    else if (char === "(" || char === "[") depth++
    else if (char === ")" || char === "]") depth--
    else if (char === "," && depth === 0) {
      parts.push(text.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(text.slice(start).trim())
  return parts.filter(Boolean)
}

// `container` is a sheet, or a rule that has rules in it
function strip(container) {
  const rules = container.cssRules
  if (!rules) return
  for (let i = rules.length - 1; i >= 0; i--) {
    const rule = rules[i]
    try {
      if (rule.styleSheet) {
        // @import: the rules are in a sheet of their own (Foundry's own styles are made of such imports)
        cleanSheet(rule.styleSheet)
      } else if (typeof rule.selectorText === "string") {
        const selectors = splitSelectors(rule.selectorText)
        const kept = selectors.filter(selector => !selector.includes(":hover"))
        if (kept.length === 0) {
          container.deleteRule(i)
          continue
        }
        if (kept.length < selectors.length) rule.selectorText = kept.join(", ")
        if (rule.cssRules?.length) strip(rule) // nested rules
      } else if (rule.cssRules?.length) {
        strip(rule) // @layer, @media, @supports, @container...
      }
    } catch (e) {
      // a rule that can't be changed stays as it is
    }
  }
}

function cleanSheet(sheet) {
  if (!sheet || cleaned.has(sheet)) return
  cleaned.add(sheet)
  try {
    strip(sheet)
  } catch (e) {
    // a sheet of another site can't be read
  }
}

function cleanNode(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const elements = node.matches("style, link[rel~='stylesheet']") ? [node] : []
  elements.push(...(node.querySelectorAll?.("style, link[rel~='stylesheet']") ?? []))
  for (const element of elements) {
    if (element.sheet) cleanSheet(element.sheet)
    else
      element.addEventListener("load", () => cleanSheet(element.sheet), {
        once: true,
      })
  }
}

// Called whenever a finger is used, does its work once
export function installHoverRemoval() {
  if (observer) return
  for (const sheet of document.styleSheets) cleanSheet(sheet)
  for (const sheet of document.adoptedStyleSheets ?? []) cleanSheet(sheet)
  observer = new MutationObserver(mutations => {
    for (const mutation of mutations) mutation.addedNodes.forEach(cleanNode)
  })
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  })
}
