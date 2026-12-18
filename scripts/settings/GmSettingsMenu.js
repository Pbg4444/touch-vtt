import {openPaletteEditor} from "/scripts/settings/PaletteEditor.js"
import {GM_SETTINGS, ALLOW_OUT_OF_RANGE, buildRows, parseForm, withVersion} from "/scripts/settings/GmSettings.js"

const template = name => `modules/${MODULE_NAME}/templates/${name}`

async function loadRows(names) {
  await foundry.applications.handlebars.loadTemplates(names.map(template))
}

// A slider with a number field that takes what the slider can't: beyond its end if isAllowed(), below its start down to data-lowest.
// (Foundry's range picker would pull them back into the range.)
export function wireRange(wrapper, isAllowed = () => false) {
  const slider = wrapper.querySelector('input[type="range"]')
  const number = wrapper.querySelector('input[type="number"]')
  const limit = () => {
    if (number.value !== "" && Number(number.value) > Number(slider.max) && !isAllowed()) number.value = slider.max
    slider.value = number.value
  }
  slider.addEventListener("input", () => {
    number.value = slider.value
  })
  number.addEventListener("input", limit)
  number.addEventListener("change", () => {
    if (number.value === "") number.value = slider.value
    const lowest = number.dataset.lowest
    if (lowest !== undefined && Number(number.value) < Number(lowest)) number.value = lowest
    limit()
  })
  limit()
}

// The same in place of a setting's field in the settings window
export function replaceRangePicker(picker, definition, isAllowed) {
  const {min, max, step} = definition.range
  const wrapper = document.createElement("div")
  wrapper.className = "touch-vtt-range"
  const slider = Object.assign(document.createElement("input"), {
    type: "range",
    min,
    max,
    step,
  })
  const number = Object.assign(document.createElement("input"), {
    type: "number",
    step: "any",
    value: Number(picker.value),
  })
  number.name = picker.getAttribute("name")
  number.dataset.lowest = definition.lowest ?? min
  slider.disabled = picker.disabled === true
  wrapper.append(slider, number)
  picker.replaceWith(wrapper)
  wireRange(wrapper, isAllowed)
  return wrapper
}

export function recheckOnAllowChange(checkbox, root) {
  checkbox.addEventListener("change", () => {
    root.querySelectorAll('.touch-vtt-range input[type="number"]').forEach(number => number.dispatchEvent(new Event("input")))
  })
}

export function createAdvancedSection(title) {
  const details = document.createElement("details")
  details.className = "touch-vtt-advanced"
  const summary = document.createElement("summary")
  summary.textContent = title
  details.append(summary)
  return details
}

// (The defaults are read at startup)
async function askToReload(everyone) {
  const title = game.i18n.localize("SETTINGS.ReloadPromptTitle")
  const content = `<p>${game.i18n.localize("SETTINGS.ReloadPromptBody")}</p>`
  const reload = await foundry.applications.api.DialogV2.confirm({
    window: {title},
    content,
  })
  if (!reload) return
  if (everyone && game.user.isGM) game.socket.emit("reload")
  foundry.utils.debouncedReload()
}

// A panel with rows of settings: rowsTemplates are the partials that partTemplate includes, save(data) gets the expanded form data,
// enhance(element) is called when it is shown
function makePanel({id, title, width, rowsTemplates, partTemplate, getRows, save, enhance}) {
  const {ApplicationV2, HandlebarsApplicationMixin} = foundry.applications.api
  return class SettingsPanel extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id,
      tag: "form",
      classes: ["touch-vtt-gm-settings"],
      window: {
        title,
        icon: "fa-solid fa-sliders",
        contentClasses: ["standard-form"],
      },
      position: {width},
      form: {
        closeOnSubmit: true,
        handler: async (event, form, formData) => save(foundry.utils.expandObject(formData.object)),
      },
    }

    static PARTS = {
      settings: {
        template: template(partTemplate),
        scrollable: [".gm-settings"],
      },
      footer: {template: "templates/generic/form-footer.hbs"},
    }

    async _prepareContext(options) {
      await loadRows(rowsTemplates)
      const context = await super._prepareContext(options)
      Object.assign(context, getRows())
      context.buttons = [{type: "submit", icon: "fa-solid fa-save", label: "SETTINGS.Save"}]
      return context
    }

    _onRender(context, options) {
      super._onRender(context, options)
      enhance(this.element)
    }
  }
}

export function createGmSettingsMenu(definitions, getEntries) {
  return makePanel({
    id: `${MODULE_NAME}-gm-settings`,
    title: `${MODULE_DISPLAY_NAME} - Settings for all players`,
    width: 760,
    rowsTemplates: ["gm-settings-row.hbs", "gm-settings-rows.hbs"],
    partTemplate: "gm-settings.hbs",
    getRows: () => {
      const rows = buildRows(definitions, getEntries())
      return {
        rows: rows.filter(row => !row.isAdvanced),
        advancedRows: rows.filter(row => row.isAdvanced),
      }
    },
    save: async data => {
      await game.settings.set(MODULE_NAME, GM_SETTINGS, withVersion(parseForm(definitions, data)))
      await askToReload(true)
    },
    enhance: element => {
      const allowBox = element.querySelector(`[name="value.${ALLOW_OUT_OF_RANGE}"]`)
      element.querySelectorAll(".touch-vtt-range").forEach(wrapper => wireRange(wrapper, () => allowBox.checked))
      recheckOnAllowChange(allowBox, element)
      // The palette editor works on the panel's field, kept until it is saved
      element.querySelectorAll(".touch-vtt-palette-gm").forEach(button => {
        const field = button.closest(".value").querySelector('input[type="hidden"]')
        button.addEventListener("click", () => {
          openPaletteEditor(button, {
            startColors: JSON.parse(field.value),
            title: "Palette colors for all players",
            onChange: next => {
              field.value = JSON.stringify(next)
            },
          })
        })
      })
    },
  })
}

// The advanced section follows the search of the settings window: hidden when nothing in it is found, open while something is. The note
// about forced settings is hidden unless a forced setting is found.
export function followSearch(root, details, groups, note, forcedGroups = []) {
  const search = root.querySelector('input[type="search"]')
  const hidden = group => getComputedStyle(group).display === "none"
  let userOpen = details.open
  let changing = false
  details.addEventListener("toggle", () => {
    if (changing) changing = false
    else userOpen = details.open
  })
  const refresh = () => {
    const searching = search.value.trim() !== ""
    const found = groups.some(group => !hidden(group))
    details.hidden = searching && !found
    if (note) note.hidden = searching && !forcedGroups.some(group => !hidden(group))
    const open = searching && found ? true : userOpen
    if (details.open !== open) {
      changing = true
      details.open = open
    }
  }
  // After Foundry has filtered
  search.addEventListener("input", () => requestAnimationFrame(refresh))
  const observer = new MutationObserver(refresh)
  for (const group of new Set([...groups, ...forcedGroups]))
    observer.observe(group, {
      attributes: true,
      attributeFilter: ["class", "hidden", "style"],
    })
  refresh()
}
