import type { Ref } from 'vue'
import { timesOf } from '@shared/lib/clock'
import { toLocalDay } from '@entities/calendar'
import { changedPeriod, draggedPeriod, minutesAt, type EventPart, type Period } from '../helpers/drag-time'

const COLUMN = '[data-time-grid-date]'
const EVENT = '.sx__time-grid-event'
const STARTS_AFTER_PX = 5
const EDGE_PX = 48
const SCROLL_STEP = 12
const HANDLE_PX = 8
const CURSORS: Record<EventPart, string> = { whole: 'grab', start: 'ns-resize', end: 'ns-resize' }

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

interface Change {
  part: EventPart
  before: Period
  offset: number
  x: number
  y: number
  startX: number
  startY: number
  moved: boolean
}

export const useDragToCreate = (
  root: Readonly<Ref<HTMLElement | null>>,
  waiting: Ref<NewEventPreview | null>,
  redrawOn: Ref<unknown>[],
  onCreate: (period: Period) => void,
  onMove: (period: Period) => void,
) => {
  let drag: Drag | null = null
  let change: Change | null = null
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

  const scrollAtEdges = (column: HTMLElement, y: number) => {
    const scroller = scrollParent(column)
    if (!scroller) return

    const { top, bottom } = scroller.getBoundingClientRect()
    if (y > bottom - EDGE_PX) scroller.scrollTop += SCROLL_STEP
    else if (y < top + EDGE_PX * 2) scroller.scrollTop -= SCROLL_STEP
  }

  const columnAt = (x: number) => {
    const columns = [...(root.value?.querySelectorAll<HTMLElement>(COLUMN) ?? [])]
    return columns.find((column) => {
      const { left, right } = column.getBoundingClientRect()
      return x >= left && x < right
    })
  }

  const same = (one: Period, two: Period) => one.start.getTime() === two.start.getTime() && one.end.getTime() === two.end.getTime()

  const changeTo = (period: Period) => {
    if (!waiting.value || same(period, waiting.value)) return
    draw({ title: waiting.value.title, ...period })
    onMove(period)
  }

  const follow = () => {
    if (drag?.moved) {
      scrollAtEdges(drag.column, drag.y)
      draw({ title: '', ...periodOf(drag) })
    } else if (change?.moved) {
      const column = columnAt(change.x) ?? box.closest<HTMLElement>(COLUMN)
      if (column) {
        scrollAtEdges(column, change.y)
        changeTo(changedPeriod(change.before, change.part, column.dataset.timeGridDate!, minutesAt(change.y - change.offset, column.getBoundingClientRect())))
      }
    } else return

    frame = requestAnimationFrame(follow)
  }

  const edgeOf = ({ start, end }: Period, part: EventPart) => {
    const { top, height } = box.closest<HTMLElement>(COLUMN)!.getBoundingClientRect()
    const edge = part === 'end' ? end : start
    const minutes = edge.toDateString() === start.toDateString() ? edge.getHours() * 60 + edge.getMinutes() : 1440
    return top + (minutes / 1440) * height
  }

  const partAt = ({ clientX: x, clientY: y, target }: PointerEvent): EventPart | null => {
    const isFree = target instanceof HTMLElement && (target.dataset.panelOverlay !== undefined || root.value?.contains(target))
    const column = box.closest<HTMLElement>(COLUMN)
    if (!isFree || !waiting.value || !column) return null

    const { left, right, top, bottom } = box.getBoundingClientRect()
    const visible = scrollParent(column)?.getBoundingClientRect()
    if (x < left || x > right || y < top || y > bottom || (visible && (y < visible.top || y > visible.bottom))) return null

    const handle = Math.min(HANDLE_PX, (bottom - top) / 3)
    return y > bottom - handle ? 'end' : y < top + handle ? 'start' : 'whole'
  }

  const showCursor = (cursor: string) => {
    document.documentElement.style.cursor = cursor
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    root.value?.classList.remove('is-creating')
    box.classList.remove('is-moving')
    showCursor('')
    drag = null
    change = null
  }

  const skipNextClick = () => {
    skipsClick = true
    setTimeout(() => {
      skipsClick = false
    }, 50)
  }

  useEventListener(window, 'pointerdown', (event) => {
    const part = event.pointerType === 'mouse' && event.button === 0 ? partAt(event) : null
    if (!part || !waiting.value) return

    event.preventDefault()
    event.stopPropagation()
    const { start, end } = waiting.value
    change = {
      part,
      before: { start, end },
      offset: event.clientY - edgeOf({ start, end }, part),
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    }
  }, { capture: true })

  useEventListener(root, 'pointerdown', (event) => {
    skipsClick = false
    const target = event.target as HTMLElement
    const column = target.closest<HTMLElement>(COLUMN)
    if (event.pointerType !== 'mouse' || event.button !== 0 || !column || target.closest(EVENT)) return

    drag = { column, from: minutesAt(event.clientY, column.getBoundingClientRect()), startY: event.clientY, y: event.clientY, moved: false }
  })

  useEventListener(window, 'pointermove', (event) => {
    if (change) {
      change.x = event.clientX
      change.y = event.clientY
      if (change.moved || Math.hypot(change.x - change.startX, change.y - change.startY) < STARTS_AFTER_PX) return

      change.moved = true
      box.classList.add('is-moving')
      showCursor(change.part === 'whole' ? 'grabbing' : CURSORS[change.part])
      follow()
      return
    }
    if (!drag) {
      const part = waiting.value && event.pointerType === 'mouse' ? partAt(event) : null
      if (waiting.value) showCursor(part ? CURSORS[part] : '')
      return
    }
    drag.y = event.clientY
    if (drag.moved || Math.abs(event.clientY - drag.startY) < STARTS_AFTER_PX) return

    drag.moved = true
    root.value?.classList.add('is-creating')
    follow()
  })

  useEventListener(window, 'pointerup', () => {
    if (change) {
      stop()
      skipNextClick()
      return
    }
    if (!drag) return

    const period = drag.moved ? periodOf(drag) : null
    stop()
    if (!period) return

    skipNextClick()
    onCreate(period)
  })

  useEventListener(window, 'keydown', (event) => {
    if (event.key !== 'Escape' || !(drag?.moved || change?.moved)) return

    event.stopImmediatePropagation()
    const before = change?.before
    stop()
    skipNextClick()
    if (before) changeTo(before)
    else draw(waiting.value)
  }, { capture: true })

  useEventListener(window, 'click', (event) => {
    if (!skipsClick) return
    skipsClick = false
    event.stopPropagation()
  }, { capture: true })

  watch([waiting, ...redrawOn], () => {
    if (!waiting.value) showCursor('')
    if (!drag?.moved) requestAnimationFrame(() => draw(waiting.value))
  }, { flush: 'post' })

  onScopeDispose(() => {
    stop()
    box.remove()
  })
}
