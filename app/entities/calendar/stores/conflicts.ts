import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'

export const useConflictsStore = defineStore('conflicts', () => {
  const kept = shallowRef(new Set<string>())
  const version = ref(0)
  const isLoaded = ref(false)

  const setKept = (pairs: string[]) => {
    kept.value = new Set(pairs)
    isLoaded.value = true
  }

  const changed = () => {
    version.value++
  }

  const reset = () => {
    kept.value = new Set()
    isLoaded.value = false
  }

  return { kept, version, isLoaded, setKept, changed, reset }
})
