// What differs between v13 templates (MeasuredTemplate, TemplateLayer) and v14's, which are regions (drawn in Measured Template Mode,
// pre-made ones placed with RegionLayer#placeRegion)

export function usesRegions() {
  return game.release.generation >= 14
}

export function templateLayer() {
  return usesRegions() ? canvas.regions : canvas.templates
}

export function templateLayerPath() {
  return usesRegions() ? "foundry.canvas.layers.RegionLayer" : "foundry.canvas.layers.TemplateLayer"
}

export function templatePlaceablePath() {
  return usesRegions() ? "foundry.canvas.placeables.Region" : "foundry.canvas.placeables.MeasuredTemplate"
}

function templateDocumentName() {
  return usesRegions() ? "Region" : "MeasuredTemplate"
}

// "controlMeasuredTemplate", "controlRegion"...
export function templateHook(action) {
  return `${action}${templateDocumentName()}`
}

// Regions that are not templates (a teleporter...) get the buttons too: in v14, those of Measured Template Mode off
export function isRegion(placeable) {
  return (placeable.document ?? placeable).documentName === "Region"
}

export function isNormalRegion(placeable) {
  return isRegion(placeable) && !(usesRegions() && canvas.regions.templateMode)
}

// The layers that the buttons of placed templates and regions are for
export function hudLayers() {
  return usesRegions() ? [canvas.regions] : [canvas.templates, canvas.regions]
}

export function hudHooks(action) {
  return usesRegions() ? [`${action}Region`] : [`${action}MeasuredTemplate`, `${action}Region`]
}

export function hudLayerPaths() {
  return usesRegions() ? [templateLayerPath()] : [templateLayerPath(), "foundry.canvas.layers.RegionLayer"]
}

export function templateModeActive() {
  return !usesRegions() || canvas.regions.templateMode
}

// The preview of a pre-made template that is being placed: RegionLayer#placeRegion's, or an "api" preview (made outside of Foundry's
// workflows; the clone of a dragged region is one for a moment too)
export function isPlacementPreview(preview) {
  if (!usesRegions()) return false
  return canvas.regions._placementContext?.preview === preview || preview._previewType === "api"
}

// The points of a region's biggest polygon, in world coordinates
export function regionOutline(region) {
  let best = null
  let bestSize = -1
  for (const {points} of region.document.polygons) {
    if (points.length < 6) continue
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity
    for (let i = 0; i + 1 < points.length; i += 2) {
      minX = Math.min(minX, points[i])
      maxX = Math.max(maxX, points[i])
      minY = Math.min(minY, points[i + 1])
      maxY = Math.max(maxY, points[i + 1])
    }
    const size = (maxX - minX) * (maxY - minY)
    if (size > bestSize) {
      bestSize = size
      best = points
    }
  }
  if (!best) return null
  const result = []
  for (let i = 0; i + 1 < best.length; i += 2) result.push({x: best[i], y: best[i + 1]})
  return result
}

// The origin of a region's first shape, or the middle of its bounds (emanations have no origin)
export function regionOrigin(region) {
  const shape = region.document.shapes[0]
  if (Number.isFinite(shape?.x) && Number.isFinite(shape?.y)) return {x: shape.x, y: shape.y}
  const bounds = region.bounds
  return {x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2}
}

// (Tested at the bottom of the region, so that its elevation always fits)
export function regionContainsPoint(region, point) {
  return region.document.testPoint({x: point.x, y: point.y, elevation: region.document.elevation.bottom})
}

// Only v14 selects templates by their area (v13 by their source button)
export function templateContainsPoint(template, point) {
  return usesRegions() && regionContainsPoint(template, point)
}

// How far a point is from the edge of a rectangle (inside or outside)
export function distanceToEdge(rect, point) {
  const dx = Math.max(rect.x - point.x, 0, point.x - (rect.x + rect.width))
  const dy = Math.max(rect.y - point.y, 0, point.y - (rect.y + rect.height))
  if (dx > 0 || dy > 0) return Math.hypot(dx, dy)
  return Math.min(point.x - rect.x, rect.x + rect.width - point.x, point.y - rect.y, rect.y + rect.height - point.y)
}

// How far a point is from the segment a-b
export function distanceToSegment(point, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const lengthSquared = dx * dx + dy * dy
  const t = lengthSquared === 0 ? 0 : Math.min(Math.max(((point.x - ax) * dx + (point.y - ay) * dy) / lengthSquared, 0), 1)
  return Math.hypot(point.x - (ax + t * dx), point.y - (ay + t * dy))
}

// How far a point is from the real outline of a region
export function distanceToRegionOutline(region, point) {
  let best = Infinity
  for (const {points} of region.document.polygons) {
    if (points.length < 4) continue
    for (let i = 0; i + 1 < points.length; i += 2) {
      const j = (i + 2) % points.length
      best = Math.min(best, distanceToSegment(point, points[i], points[i + 1], points[j], points[j + 1]))
    }
  }
  return Number.isFinite(best) ? best : distanceToEdge(region.bounds, point)
}

// Not circles, rectangles, and other shapes that look the same turned
export function canRotateTemplate(template) {
  if (isRegion(template)) {
    return template.document.shapes.some(shape => !["rectangle", "circle"].includes(shape.type) && shape.hasRotationalSymmetry !== true)
  }
  return !["circle", "rect"].includes(template.document.t)
}

export function isPointedTemplate(template) {
  if (isRegion(template)) return template.document.shapes.some(shape => ["cone", "line"].includes(shape.type))
  return ["cone", "ray"].includes(template.document.t)
}

export function rawTemplateColor(document) {
  if (isRegion(document)) return document.color
  return document.fillColor || document.borderColor
}

export function templateColorUpdate(document, color) {
  return isRegion(document) ? {color} : {fillColor: color, borderColor: color}
}

export function rotatePlacedTemplate(document, step) {
  if (isRegion(document)) {
    const shapes = document.shapes.map(shape => {
      const copy = shape.clone()
      copy.rotate(step)
      return copy.toObject()
    })
    return document.update({shapes})
  }
  return document.update({
    direction: (((document.direction + step) % 360) + 360) % 360,
  })
}
