import type { EventTemplate } from '../helpers/template-form'

export const useEventTemplatesStore = defineStore('event-templates', () => {
  const templates = ref<EventTemplate[]>([])
  const isLoaded = ref(false)

  const setTemplates = (value: EventTemplate[]) => {
    templates.value = value
    isLoaded.value = true
  }

  const reset = () => {
    templates.value = []
    isLoaded.value = false
  }

  return { templates, isLoaded, setTemplates, reset }
})
