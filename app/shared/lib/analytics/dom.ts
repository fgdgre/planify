import {
  SECTIONS_WITHOUT_VIEW_EVENT,
  TRACKED_ELEMENTS,
  TRACKED_SECTIONS,
  type AnalyticsEvent,
  type ClickEvent,
  type TrackedElement,
  type TrackedSection,
} from './config'
import { normalizePath } from './sanitize'

const TRACK_ATTRIBUTE = 'data-track'
const SECTION_ATTRIBUTE = 'data-track-section'
const UNTAGGED_LINK = 'untagged_link'

type Track = (event: AnalyticsEvent, props: Record<string, unknown>) => void

interface ClickDescription {
  event: ClickEvent
  props: { name: string; section?: string; destination?: string }
}

interface SectionObserver {
  observe(element: Element): void
  unobserve(element: Element): void
  disconnect(): void
}

type SectionEntry = { target: Element; isIntersecting: boolean }
type CreateSectionObserver = (callback: (entries: SectionEntry[]) => void) => SectionObserver

export const trackClick = (name: TrackedElement) => ({ [TRACK_ATTRIBUTE]: name })

export const trackSection = (name: TrackedSection) => ({ [SECTION_ATTRIBUTE]: name })

const isSection = (name: string | null | undefined): name is TrackedSection =>
  (TRACKED_SECTIONS as readonly string[]).includes(name ?? '')

function destinationOf(anchor: Element | null, origin: string): string | undefined {
  const href = anchor?.getAttribute('href')
  if (!href) return undefined

  try {
    const url = new URL(href, origin)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return url.protocol.replace(':', '')
    if (url.origin !== new URL(origin).origin) return url.hostname
    return `${normalizePath(url.pathname)}${url.hash}`
  } catch {
    return undefined
  }
}

export function describeClick(target: Element, origin: string): ClickDescription | null {
  const tagged = target.closest(`[${TRACK_ATTRIBUTE}]`)
  const anchor = (tagged ?? target).closest('a[href]')
  if (!tagged && !anchor) return null

  const taggedName = tagged?.getAttribute(TRACK_ATTRIBUTE)
  const event = tagged ? (TRACKED_ELEMENTS as Record<string, ClickEvent>)[taggedName ?? ''] : 'link_click'
  if (!event) return null

  const sectionName = (tagged ?? target).closest(`[${SECTION_ATTRIBUTE}]`)?.getAttribute(SECTION_ATTRIBUTE)
  const destination = destinationOf(anchor, origin)

  return {
    event,
    props: {
      name: taggedName ?? UNTAGGED_LINK,
      ...(isSection(sectionName) && { section: sectionName }),
      ...(destination && { destination }),
    },
  }
}

export function installClickTracking(root: Element | Document, track: Track, origin: string): () => void {
  const onClick = (event: Event) => {
    if (!(event.target instanceof Element)) return

    const click = describeClick(event.target, origin)
    if (click) track(click.event, click.props)
  }

  root.addEventListener('click', onClick, true)
  return () => root.removeEventListener('click', onClick, true)
}

const createViewportObserver: CreateSectionObserver | undefined =
  typeof IntersectionObserver === 'undefined'
    ? undefined
    : (callback) => new IntersectionObserver(callback, { rootMargin: '-40% 0px -40% 0px' })

export function installSectionTracking(
  root: Element | Document,
  track: Track,
  createObserver: CreateSectionObserver | undefined = createViewportObserver,
) {
  let seen = new Set<Element>()
  let watched = new Set<Element>()

  const observer = createObserver?.((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || seen.has(entry.target)) continue

      seen.add(entry.target)
      observer?.unobserve(entry.target)
      track('section_view', { section: entry.target.getAttribute(SECTION_ATTRIBUTE) })
    }
  })

  const scan = () => {
    if (!observer) return

    for (const element of root.querySelectorAll(`[${SECTION_ATTRIBUTE}]`)) {
      const name = element.getAttribute(SECTION_ATTRIBUTE)
      if (watched.has(element) || !isSection(name) || SECTIONS_WITHOUT_VIEW_EVENT.includes(name)) continue

      watched.add(element)
      observer.observe(element)
    }
  }

  const reset = () => {
    observer?.disconnect()
    seen = new Set()
    watched = new Set()
  }

  return { scan, reset }
}
