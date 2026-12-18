// Scene controls are a record of groups (v13+), each with a record of tools. A tool goes at the end of its group, after the tools that
// are there already (Foundry sorts them by their order).
export function addSceneControlButton(menuStructure, category, button) {
  const tools = menuStructure[category]?.tools
  if (!tools) return
  const last = Math.max(0, ...Object.values(tools).map(tool => tool.order ?? 0))
  tools[button.name] = {order: last + 1, ...button}
}
