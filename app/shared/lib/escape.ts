type Layer = { close: () => void }

const OPEN_MENU = '[data-reka-popper-content-wrapper]'
const layers: Layer[] = []

const closeTop = (event: KeyboardEvent) => {
  const top = layers.at(-1)
  if (event.key !== 'Escape' || event.isComposing || !top || document.querySelector(OPEN_MENU)) return

  event.stopPropagation()
  top.close()
}

const remove = (layer: Layer) => {
  const index = layers.indexOf(layer)
  if (index >= 0) layers.splice(index, 1)
  if (!layers.length) window.removeEventListener('keydown', closeTop, { capture: true })
}

export const useEscape = (isOpen: () => boolean, close: () => void) => {
  const layer = { close }

  watch(isOpen, (open) => {
    remove(layer)
    if (!open) return
    if (!layers.length) window.addEventListener('keydown', closeTop, { capture: true })
    layers.push(layer)
  }, { immediate: true })

  onScopeDispose(() => remove(layer))
}
