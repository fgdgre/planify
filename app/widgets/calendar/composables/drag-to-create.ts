import type { Ref } from 'vue'
import { timesOf } from '@shared/lib/clock'
import { toLocalDay } from '@entities/calendar'
import { draggedPeriod, minutesAt } from '../helpers/drag-time'

const COLUMN = '[data-time-grid-date]'
const EVENT = '.sx__time-grid-event'
const STARTS_AFTER_PX = 5
const EDGE_PX = 48
const SCROLL_STEP = 12

export interface NewEventPreview {
  title: string
  start: Date
  end: Date
}

interface Drag {
  column: HTMLElement
  from: number
  startY: number
  y: number
  moved: boolean
}

export const useDragToCreate = (
  root: Readonly<Ref<HTMLElement | null>>,
  waiting: Ref<NewEventPreview | null>,
  redrawOn: Ref<unknown>[],
  onCreate: (period: { start: Date; end: Date }) => void,
) => {
  let drag: Drag | null = null
  let skipsClick = false
  let frame = 0

  const box = document.createElement('div')
  box.className = 'planify-new-event'
  box.dataset.testid = 'new-event-preview'
  const [title, time] = [document.createElement('p'), document.createElement('p')]
  box.append(title, time)

  const draw = (preview: NewEventPreview | null) => {
    const column = preview && root.value?.querySelector<HTMLElement>(`[data-time-grid-date="${toLocalDay(preview.start)}"]`)
    if (!preview || !column) return box.remove()

    const midnight = new Date(preview.start.getFullYear(), preview.start.getMonth(), preview.start.getDate())
    const from = preview.start.getHours() * 60 + preview.start.getMinutes()
    const isNextDay = preview.end.getTime() >= new Date(midnight.getFullYear(), midnight.getMonth(), midnight.getDate() + 1).getTime()
    const to = isNextDay ? 1440 : preview.end.getHours() * 60 + preview.end.getMinutes()

    title.textContent = preview.title.trim() || 'New event'
    time.textContent = timesOf(preview.start, preview.end)
    box.style.top = `${(from / 1440) * 100}%`
    box.style.height = `${(Math.max(15, to - from) / 1440) * 100}%`
    box.classList.toggle('is-short', to - from < 45)
    if (box.parentElement !== column) column.append(box)
  }

  const periodOf = ({ column, from, y }: Drag) => draggedPeriod(column.dataset.timeGridDate!, from, minutesAt(y, column.getBoundingClientRect()))

  const scrollParent = (element: HTMLElement) => {
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight) return parent
    }
    return null
  }

  const follow = () => {
    if (!drag?.moved) return

    const scroller = scrollParent(drag.column)
    if (scroller) {
      const { top, bottom } = scroller.getBoundingClientRect()
      if (drag.y > bottom - EDGE_PX) scroller.scrollTop += SCROLL_STEP
      else if (drag.y < top + EDGE_PX * 2) scroller.scrollTop -= SCROLL_STEP
    }

    draw({ title: '', ...periodOf(drag) })
    frame = requestAnimationFrame(follow)
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    root.value?.classList.remove('is-creating')
    drag = null
  }

  useEventListener(root, 'pointerdown', (event) => {
    skipsClick = false
    const target = event.target as HTMLElement
    const column = target.closest<HTMLElement>(COLUMN)
    if (event.pointerType !== 'mouse' || event.button !== 0 || !column || target.closest(EVENT)) return

    drag = { column, from: minutesAt(event.clientY, column.getBoundingClientRect()), startY: event.clientY, y: event.clientY, moved: false }
  })

  useEventListener(window, 'pointermove', (event) => {
    if (!drag) return
    drag.y = event.clientY
    if (drag.moved || Math.abs(event.clientY - drag.startY) < STARTS_AFTER_PX) return

    drag.moved = true
    root.value?.classList.add('is-creating')
    follow()
  })

  useEventListener(window, 'pointerup', () => {
    if (!drag) return

    const period = drag.moved ? periodOf(drag) : null
    stop()
    if (!period) return

    skipsClick = true
    setTimeout(() => {
      skipsClick = false
    }, 50)
    onCreate(period)
  })

  useEventListener(window, 'keydown', (event) => {
    if (event.key !== 'Escape' || !drag?.moved) return
    stop()
    draw(waiting.value)
  })

  useEventListener(root, 'click', (event) => {
    if (!skipsClick) return
    skipsClick = false
    event.stopPropagation()
  }, { capture: true })

  watch([waiting, ...redrawOn], () => {
    if (!drag?.moved) requestAnimationFrame(() => draw(waiting.value))
  }, { flush: 'post' })

  onScopeDispose(() => {
    stop()
    box.remove()
  })
}
