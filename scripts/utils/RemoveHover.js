// Removes the hover effects of the CSS (the "Remove hover effects" setting). On a touch screen the browser leaves an element hovered
// after it was tapped, so buttons would stay lit.
//
// Foundry's styles don't keep their rules at the top of the sheet: they are in @layer blocks (and @media, @supports...), a rule can
// hold other rules (CSS nesting: `button { &:hover {...} }`), and a sheet imports other sheets (@import). All of those are searched. A rule for several selectors keeps the ones that
// aren't about hovering. Sheets that come later (an application that is opened for the first time, a module) are cleaned when they arrive.

import {debugLog} from "../logic/DebugOverlay.js"

const cleaned = new WeakSet()
let observer = null
let changedRules = 0     //< how many rules were deleted or changed since the last report
let sheetsCleaned = 0
let sheetsUnreadable = 0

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
          changedRules++
          continue
        }
        if (kept.length < selectors.length) {
          rule.selectorText = kept.join(", ")
          changedRules++
        }
        if (rule.cssRules?.length) strip(rule)   // nested rules
      } else if (rule.cssRules?.length) {
        strip(rule)   // @layer, @media, @supports, @container...
      }
    } catch (e) {
      // a rule that can't be changed stays as it is
    }
  }
}

function cleanSheet(sheet) {
  if (!sheet || cleaned.has(sheet)) return
  cleaned.add(sheet)
  sheetsCleaned++
  try {
    strip(sheet)
  } catch (e) {
    // a sheet of another site can't be read
    sheetsUnreadable++
  }
}

function cleanNode(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const elements = node.matches("style, link[rel~='stylesheet']") ? [node] : []
  elements.push(...node.querySelectorAll?.("style, link[rel~='stylesheet']") ?? [])
  for (const element of elements) {
    if (element.sheet) cleanSheet(element.sheet)
    else element.addEventListener("load", () => cleanSheet(element.sheet), {once: true})
  }
}

// What is left of the hover rules, for the log: how many, and the first few
function leftOver(container, found = {count: 0, samples: []}, depth = 0) {
  if (depth > 12) return found
  let rules
  try {
    rules = container.cssRules
  } catch (e) {
    return found
  }
  for (const rule of rules ?? []) {
    if (rule.styleSheet) leftOver(rule.styleSheet, found, depth + 1)
    if (typeof rule.selectorText === "string" && rule.selectorText.includes(":hover")) {
      found.count++
      if (found.samples.length < 4) found.samples.push(rule.selectorText.slice(0, 90))
    }
    if (rule.cssRules?.length) leftOver(rule, found, depth + 1)
  }
  return found
}

function report(what) {
  const left = {count: 0, samples: []}
  for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])]) leftOver(sheet, left)
  debugLog(`hover removal (${what}): ${changedRules} rules removed or changed in ${sheetsCleaned} sheets (${sheetsUnreadable} unreadable), ${left.count} hover rules left${left.samples.length ? ": " + left.samples.join(" | ") : ""}`)
  changedRules = 0
  sheetsCleaned = 0
  sheetsUnreadable = 0
}

let installed = false

// (Called whenever a finger is used, and does its work once)
export function installHoverRemoval() {
  if (installed) return
  installed = true
  for (const sheet of document.styleSheets) cleanSheet(sheet)
  for (const sheet of document.adoptedStyleSheets ?? []) cleanSheet(sheet)
  report("start")
  if (observer) return
  observer = new MutationObserver(mutations => {
    for (const mutation of mutations) mutation.addedNodes.forEach(cleanNode)
    if (changedRules > 0) report("late sheet")
  })
  observer.observe(document.documentElement, {childList: true, subtree: true})
}
