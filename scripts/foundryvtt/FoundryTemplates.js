// Foundry 14 removed the MeasuredTemplate document: templates are now Scene Regions that are drawn in "Measured Template Mode"
// (RegionLayer#templateMode), and pre-made templates are placed with RegionLayer#placeRegion. Everything that differs between
// v13 (MeasuredTemplate, TemplateLayer) and v14 (Region, RegionLayer) is kept in this file, so the rest of the module can ask for
// "the template layer", "the template under this point" and so on, without caring about the version.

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

// The name of the placeable's document, and the key of the group of tools in the scene controls
export function templateDocumentName() {
  return usesRegions() ? "Region" : "MeasuredTemplate"
}

export function templateControlsGroup() {
  return usesRegions() ? "regions" : "templates"
}

// The hooks that tell us about the selection, change or removal of a placed template ("controlMeasuredTemplate", "controlRegion"...)
export function templateHook(action) {
  return `${action}${templateDocumentName()}`
}

// Regions that are not templates (a teleporter, a trigger...) get the color and delete buttons too. In v13 they are on the Region layer next
// to the template layer, in v14 they are the same regions as the templates, drawn with Measured Template Mode off.
export function isRegion(placeable) {
  return (placeable?.document ?? placeable)?.documentName === "Region"
}

export function isNormalRegion(placeable) {
  return isRegion(placeable) && !(usesRegions() && canvas.regions?.templateMode)
}

// The layers that the buttons of placed templates and regions are for, and the hooks of their placeables
export function hudLayers() {
  return (usesRegions() ? [canvas.regions] : [canvas.templates, canvas.regions]).filter(Boolean)
}

export function hudHooks(action) {
  return usesRegions() ? [`${action}Region`] : [`${action}MeasuredTemplate`, `${action}Region`]
}

export function hudLayerPaths() {
  return usesRegions() ? [templateLayerPath()] : [templateLayerPath(), "foundry.canvas.layers.RegionLayer"]
}

// In v14 any region can be selected, a teleporter that the GM made just as well as a spell's area. The buttons for placed
// templates only make sense for the latter, and the only thing that tells them apart is Measured Template Mode (on by default
// for players, a toggle in the controls of the Region layer for the GM).
export function templateModeActive() {
  return !usesRegions() || !!canvas.regions?.templateMode
}

// The preview of a pre-made template that is being placed (a spell, an item...) as opposed to a template that is dragged out by hand: the
// one of RegionLayer#placeRegion (its _placementContext), or a preview that something else has made: Foundry calls those "api" (a placeable
// that is made without the id of a document, outside of its own workflows; the clone of a dragged region is one for a moment too)
export function isPlacementPreview(preview) {
  if (!usesRegions()) return false
  const context = canvas.regions?._placementContext
  return context?.preview === preview || preview?._previewType === "api"
}

// The area of a region in world coordinates, as the points of its biggest polygon. (A region can be made of any number of shapes, with holes)
export function regionOutline(region) {
  const polygons = region?.document?.polygons ?? region?.polygons ?? []
  let best = null
  let bestSize = -1
  for (const polygon of polygons) {
    const points = polygon?.points
    if (!points || points.length < 6) continue
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (let i = 0; i + 1 < points.length; i += 2) {
      minX = Math.min(minX, points[i]); maxX = Math.max(maxX, points[i])
      minY = Math.min(minY, points[i + 1]); maxY = Math.max(maxY, points[i + 1])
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

// The point that a region is placed at / pointed from: the origin of its first shape if it has one (circles, cones, lines...),
// the middle of its bounds otherwise (emanations are around a token and have no origin of their own)
export function regionOrigin(region) {
  const shape = region?.document?.shapes?.[0]
  if (Number.isFinite(shape?.x) && Number.isFinite(shape?.y)) return {x: shape.x, y: shape.y}
  const bounds = region?.bounds
  return bounds ? {x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2} : {x: 0, y: 0}
}

// Does a region's area contain this point of the canvas? (RegionDocument#testPoint is what Region#testPoint, deprecated since 13, calls: with the
// bottom of the region as the elevation, and the point and elevation given in both of the ways it has been asked for)
export function regionContainsPoint(region, point) {
  try {
    const bottom = region.document?.elevation?.bottom
    const elevation = bottom ?? Math.min(region.document?.elevation?.top ?? 0, 0)
    if (typeof region.document?.testPoint === "function") {
      return !!region.document.testPoint({x: point.x, y: point.y, elevation}, elevation)
    }
  } catch (e) {
    // fall through to the bounds
  }
  return !!region.bounds?.contains(point.x, point.y)
}

// Does the area of a region contain this point of the canvas (in world coordinates)? Only v14 selects templates by their area: in v13
// a template is selected through its source button
export function templateContainsPoint(template, point) {
  return usesRegions() && regionContainsPoint(template, point)
}

// How far a point is from the edge of a rectangle: from the nearest edge if it is inside, from the rectangle if it is outside.
// (Of several things that a tap is on, the one whose edge is nearest is the one that was meant.)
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

// How far a point is from the outline of a region: its real edge, not the edge of the rectangle around it (a circle or a cone is
// far from the sides of that rectangle, and a tap on its edge is a tap on that region)
export function distanceToRegionOutline(region, point) {
  const polygons = region?.document?.polygons ?? region?.polygons ?? []
  let best = Infinity
  for (const polygon of polygons) {
    const points = polygon?.points
    if (!points || points.length < 4) continue
    for (let i = 0; i + 1 < points.length; i += 2) {
      const j = (i + 2) % points.length
      best = Math.min(best, distanceToSegment(point, points[i], points[i + 1], points[j], points[j + 1]))
    }
  }
  return Number.isFinite(best) ? best : distanceToEdge(region.bounds, point)
}

// What the shapes of a template are, for logs and for deciding how to draw buttons: "circle", "cone", "ray"... (v13 names)
export function templateKind(template) {
  if (isRegion(template)) {
    const types = (template?.document?.shapes ?? []).map(shape => shape.type)
    return types.length === 1 ? types[0] : (types.join("+") || "region")
  }
  return template?.document?.t
}

// Can a template or region be turned around? Not circles and rectangles (nor shapes that look the same after any rotation: rings...)
export function canRotateTemplate(template) {
  if (isRegion(template)) {
    const shapes = template?.document?.shapes ?? []
    return shapes.some(shape => !["rectangle", "circle"].includes(shape.type) && shape.hasRotationalSymmetry !== true)
  }
  return !["circle", "rect"].includes(template?.document?.t)
}

// Cones and lines start at their origin and can point anywhere, so the buttons stay close to that origin instead of the middle of the area
export function isPointedTemplate(template) {
  if (isRegion(template)) return (template?.document?.shapes ?? []).some(shape => ["cone", "line"].includes(shape.type))
  return ["cone", "ray"].includes(template?.document?.t)
}

// The color of a template, as the document holds it
export function rawTemplateColor(document) {
  if (isRegion(document)) return document.color
  return document.fillColor || document.borderColor
}

// The update that gives a template a color
export function templateColorUpdate(document, color) {
  return isRegion(document) ? {color} : {fillColor: color, borderColor: color}
}

// Turns a shape that is plain data (Foundry 13's regions have no rotate method): the ones with a rotation turn around their own
// middle, polygons turn around the pivot (or their own middle)
function rotateShapeData(data, degrees, pivot) {
  if ("rotation" in data) {
    data.rotation = (((data.rotation ?? 0) + degrees) % 360 + 360) % 360
  } else if (Array.isArray(data.points)) {
    const points = data.points
    const xs = points.filter((_, i) => i % 2 === 0)
    const ys = points.filter((_, i) => i % 2 === 1)
    const center = pivot ?? {x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2}
    const radians = degrees * Math.PI / 180
    const cos = Math.cos(radians)
    const sin = Math.sin(radians)
    const rotated = []
    for (let i = 0; i + 1 < points.length; i += 2) {
      const dx = points[i] - center.x
      const dy = points[i + 1] - center.y
      rotated.push(center.x + dx * cos - dy * sin, center.y + dx * sin + dy * cos)
    }
    data.points = rotated
  }
}

// Turns a placed template or region by a number of degrees. A region that doesn't start at an origin (an ellipse, a polygon) turns around
// the pivot: the middle of its area
export function rotatePlacedTemplate(document, step, pivot = null) {
  if (isRegion(document)) {
    const shapes = document.shapes.map(shape => {
      const copy = shape.clone()
      if (typeof copy.rotate === "function") {
        copy.rotate(step, pivot ? {pivot} : undefined)
        return copy.toObject()
      }
      const data = copy.toObject()
      rotateShapeData(data, step, pivot)
      return data
    })
    return document.update({shapes})
  }
  return document.update({direction: ((document.direction + step) % 360 + 360) % 360})
}
