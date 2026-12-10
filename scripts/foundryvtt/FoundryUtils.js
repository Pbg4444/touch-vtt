// Scene controls are a record of groups (v13+), each with a record of tools
export function addSceneControlButton(menuStructure, category, button) {
  const menuCategory = menuStructure[category]
  if (menuCategory) {
    menuCategory.tools[button.name] = button
  }
}
