import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { currentSectionIndex } from '../helpers/current-section'

const SCROLL_END_MS = 150

export const useSectionTabs = (container: Ref<HTMLElement | null>, sectionIds: string[]) => {
  const activeSection = ref(sectionIds[0] ?? '')

  let jumpTimer: ReturnType<typeof setTimeout> | null = null

  const waitForJumpEnd = () => {
    if (jumpTimer) clearTimeout(jumpTimer)
    jumpTimer = setTimeout(() => {
      jumpTimer = null
    }, SCROLL_END_MS)
  }

  const followScroll = () => {
    if (jumpTimer) return waitForJumpEnd()

    const area = container.value
    if (!area) return

    const areaTop = area.getBoundingClientRect().top
    const sections = sectionIds.flatMap((id) => document.getElementById(id) ?? [])
    const index = currentSectionIndex({
      tops: sections.map((section) => section.getBoundingClientRect().top - areaTop + area.scrollTop),
      scrollTop: area.scrollTop,
      clientHeight: area.clientHeight,
      scrollHeight: area.scrollHeight,
    })

    activeSection.value = sections[index]?.id ?? activeSection.value
  }

  const goToSection = (id: string) => {
    const section = document.getElementById(id)
    if (!section) return

    activeSection.value = id
    waitForJumpEnd()
    section.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  onMounted(() => container.value?.addEventListener('scroll', followScroll, { passive: true }))

  onBeforeUnmount(() => {
    container.value?.removeEventListener('scroll', followScroll)
    if (jumpTimer) clearTimeout(jumpTimer)
  })

  return { activeSection, goToSection }
}
