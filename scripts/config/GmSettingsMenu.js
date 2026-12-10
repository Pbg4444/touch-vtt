import {MODULE_NAME, MODULE_DISPLAY_NAME} from "./ModuleConstants.js"
import {GM_SETTINGS, ALLOW_OUT_OF_RANGE, buildRows, parseForm, withVersion} from "./GmSettings.js"

const template = name => `modules/${MODULE_NAME}/templates/${name}`

// The rows of a panel are partials of its templates
async function loadRows(names) {
  const load = foundry.applications?.handlebars?.loadTemplates ?? loadTemplates
  await load(names.map(template))
}

// A slider with a number field that takes what the slider can't: values beyond its end if isAllowed() says so (otherwise they are
// held to the end as soon as they are typed), and values below its start, down to data-lowest. The slider stays at its end or
// start. (Foundry's own range picker would pull such values back into the range.)
export function wireRange(wrapper, isAllowed = () => false) {
  const slider = wrapper.querySelector('input[type="range"]')
  const number = wrapper.querySelector('input[type="number"]')
  const limit = () => {
    if (number.value !== "" && Number(number.value) > Number(slider.max) && !isAllowed()) number.value = slider.max
    slider.value = number.value
  }
  slider.addEventListener("input", () => { number.value = slider.value })
  number.addEventListener("input", limit)
  number.addEventListener("change", () => {
    if (number.value === "") number.value = slider.value
    const lowest = number.dataset.lowest
    if (lowest !== undefined && Number(number.value) < Number(lowest)) number.value = lowest
    limit()
  })
  limit()
}

// The same in place of Foundry's number field (or slider) of a setting in the settings window
export function replaceRangePicker(picker, definition, isAllowed) {
  if (!picker || !definition.range) return null
  const {min, max, step} = definition.range
  const wrapper = document.createElement("div")
  wrapper.className = "touch-vtt-range"
  const slider = Object.assign(document.createElement("input"), {type: "range", min, max, step})
  const number = Object.assign(document.createElement("input"), {type: "number", step: "any", value: Number(picker.value ?? picker.getAttribute("value"))})
  number.name = picker.getAttribute("name")
  number.dataset.lowest = definition.lowest ?? min
  slider.disabled = picker.disabled === true
  wrapper.append(slider, number)
  picker.parentElement.querySelector(".range-value")?.remove()   // older versions: the number beside the slider
  picker.replaceWith(wrapper)
  wireRange(wrapper, isAllowed)
  return wrapper
}

// When values beyond the sliders stop being allowed, the ones that are beyond them are held to the end right away
export function recheckOnAllowChange(checkbox, root) {
  checkbox?.addEventListener("change", () => {
    root.querySelectorAll(".touch-vtt-range input[type=\"number\"]").forEach(number => number.dispatchEvent(new Event("input")))
  })
}

// What is only for those who go looking for it: a section that starts closed
export function createAdvancedSection(title) {
  const details = document.createElement("details")
  details.className = "touch-vtt-advanced"
  const summary = document.createElement("summary")
  summary.textContent = title
  details.append(summary)
  return details
}

// The defaults are read at startup, so a change of them needs a reload
async function askToReload(everyone) {
  const title = game.i18n.localize("SETTINGS.ReloadPromptTitle")
  const content = `<p>${game.i18n.localize("SETTINGS.ReloadPromptBody")}</p>`
  const DialogV2 = foundry.applications?.api?.DialogV2
  const reload = DialogV2 ? await DialogV2.confirm({window: {title}, content}) : await Dialog.confirm({title, content})
  if (!reload) return
  if (everyone && game.user.isGM) game.socket.emit("reload")
  foundry.utils.debouncedReload()
}

/**
 * A panel with rows of settings. Made when it is needed: the base classes are not the same in every version of Foundry
 * (and some of them don't exist in the older ones).
 *  - id, title, width
 *  - rowsTemplates: the partials with the rows, partTemplate / v1Template: the templates that include it
 *  - getRows(): the rows to show
 *  - save(data): what to do with the (expanded) data of the form
 *  - enhance(element): what to do with the panel once it is shown
 */
function makePanel({id, title, width, rowsTemplates, partTemplate, v1Template, getRows, save, enhance}) {
  if (foundry.applications?.api?.ApplicationV2 && foundry.applications.api.HandlebarsApplicationMixin) {
    const {ApplicationV2, HandlebarsApplicationMixin} = foundry.applications.api
    return class SettingsPanel extends HandlebarsApplicationMixin(ApplicationV2) {
      static DEFAULT_OPTIONS = {
        id,
        tag: "form",
        classes: ["touch-vtt-gm-settings"],
        window: {title, icon: "fa-solid fa-sliders", contentClasses: ["standard-form"]},
        position: {width},
        form: {
          closeOnSubmit: true,
          handler: async (event, form, formData) => save(foundry.utils.expandObject(formData.object)),
        },
      }

      static PARTS = {
        settings: {template: template(partTemplate), scrollable: [".gm-settings"]},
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
        super._onRender?.(context, options)
        enhance(this.element)
      }
    }
  }

  return class SettingsPanel extends FormApplication {
    static get defaultOptions() {
      return foundry.utils.mergeObject(super.defaultOptions, {
        classes: ["form"],
        popOut: true,
        template: `/${template(v1Template)}`,
        id,
        title,
        width,
        height: "auto",
        scrollY: [".gm-settings"],
      })
    }

    async getData() {
      await loadRows(rowsTemplates)
      return getRows()
    }

    activateListeners(html) {
      super.activateListeners(html)
      enhance(html[0] ?? html)
    }

    async _updateObject(event, formData) {
      await save(foundry.utils.expandObject(formData))
    }
  }
}

/**
 * The panel where the GM sets the defaults of the client settings, and forces them.
 */
export function createGmSettingsMenu(definitions, getEntries) {
  return makePanel({
    id: `${MODULE_NAME}-gm-settings`,
    title: `${MODULE_DISPLAY_NAME} - Settings for all players`,
    width: 760,
    rowsTemplates: ["gm-settings-row.hbs", "gm-settings-rows.hbs"],
    partTemplate: "gm-settings.hbs",
    v1Template: "gm-settings-v1.hbs",
    getRows: () => {
      const rows = buildRows(definitions, getEntries())
      return {rows: rows.filter(row => !row.isAdvanced), advancedRows: rows.filter(row => row.isAdvanced)}
    },
    save: async data => {
      await game.settings.set(MODULE_NAME, GM_SETTINGS, withVersion(parseForm(definitions, data)))
      await askToReload(true)
    },
    enhance: element => {
      const allowBox = element.querySelector(`[name="value.${ALLOW_OUT_OF_RANGE}"]`)
      element.querySelectorAll(".touch-vtt-range").forEach(wrapper => wireRange(wrapper, () => allowBox?.checked === true))
      recheckOnAllowChange(allowBox, element)
    },
  })
}

/**
 * The advanced section follows the search of the settings window: it is hidden when the search has hidden everything in it, and
 * open while the search has found something in it (it goes back to how it was when the search is cleared). The note about forced
 * settings is hidden during a search, unless a forced setting is among the results.
 */
export function followSearch(root, details, groups, note, forcedGroups = []) {
  const search = root.querySelector('input[type="search"], input[name="filter"]')
  const hidden = group => getComputedStyle(group).display === "none"
  let userOpen = details.open
  let changing = false
  details.addEventListener("toggle", () => {
    if (changing) changing = false
    else userOpen = details.open
  })
  const refresh = () => {
    const searching = search ? search.value.trim() !== "" : [...groups, ...forcedGroups].some(hidden)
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
  search?.addEventListener("input", () => requestAnimationFrame(refresh))
  const observer = new MutationObserver(refresh)
  for (const group of new Set([...groups, ...forcedGroups])) observer.observe(group, {attributes: true, attributeFilter: ["class", "hidden", "style"]})
  refresh()
}
