import { afterEach, describe, expect, it, vi } from 'vitest'
import { describeClick, installClickTracking, installSectionTracking, trackClick, trackSection } from '@shared/lib/analytics/dom'

const ORIGIN = 'https://planify.app'

const mount = (html: string) => {
  document.body.innerHTML = html
  return document.body
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('attribute helpers', () => {
  it('turn a configured name into the attribute the tracker reads', () => {
    expect(trackClick('hero_signup')).toEqual({ 'data-track': 'hero_signup' })
    expect(trackSection('hero')).toEqual({ 'data-track-section': 'hero' })
  })
})

describe('describeClick', () => {
  it('describes a tagged call to action with its section and destination', () => {
    mount('<section data-track-section="hero"><a id="t" data-track="hero_signup" href="/signup?ref=1#top">Start</a></section>')

    expect(describeClick(document.getElementById('t')!, ORIGIN)).toEqual({
      event: 'cta_click',
      props: { name: 'hero_signup', section: 'hero', destination: '/signup#top' },
    })
  })

  it('finds the tagged element when the click lands on something inside it', () => {
    mount('<button data-track="hero_replay"><span id="t">Replay</span></button>')

    expect(describeClick(document.getElementById('t')!, ORIGIN)).toEqual({
      event: 'button_click',
      props: { name: 'hero_replay' },
    })
  })

  it('tracks an untagged link by where it goes', () => {
    mount('<footer data-track-section="footer"><a id="t" href="/features/meeting-notes/">Notes</a></footer>')

    expect(describeClick(document.getElementById('t')!, ORIGIN)).toEqual({
      event: 'link_click',
      props: { name: 'untagged_link', section: 'footer', destination: '/features/meeting-notes' },
    })
  })

  it('keeps only the host of a link to another site', () => {
    mount('<a id="t" href="https://github.com/someone/repo?tab=readme">Code</a>')

    expect(describeClick(document.getElementById('t')!, ORIGIN)?.props.destination).toBe('github.com')
  })

  it('keeps only the scheme of a mail or phone link', () => {
    mount('<a id="t" href="mailto:jane@example.com">Mail</a>')

    expect(describeClick(document.getElementById('t')!, ORIGIN)?.props.destination).toBe('mailto')
  })

  it('ignores untagged buttons, plain content and unknown names', () => {
    mount('<button id="a">Go</button><p id="b">Text</p><button id="c" data-track="not_in_config">X</button>')

    expect(describeClick(document.getElementById('a')!, ORIGIN)).toBeNull()
    expect(describeClick(document.getElementById('b')!, ORIGIN)).toBeNull()
    expect(describeClick(document.getElementById('c')!, ORIGIN)).toBeNull()
  })
})

describe('installClickTracking', () => {
  it('reports clicks anywhere in the page and stops after cleanup', () => {
    const track = vi.fn()
    const root = mount('<a id="t" data-track="nav_login" href="/login">Log in</a>')
    const stop = installClickTracking(root, track, ORIGIN)

    document.getElementById('t')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(track).toHaveBeenCalledWith('cta_click', { name: 'nav_login', destination: '/login' })

    stop()
    document.getElementById('t')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(track).toHaveBeenCalledTimes(1)
  })
})

describe('installSectionTracking', () => {
  const fakeObserver = () => {
    const observed: Element[] = []
    let notify: (entries: Array<{ target: Element; isIntersecting: boolean }>) => void = () => {}

    const create = (callback: typeof notify) => {
      notify = callback
      return {
        observe: (element: Element) => observed.push(element),
        unobserve: (element: Element) => observed.splice(observed.indexOf(element), 1),
        disconnect: () => observed.splice(0),
      }
    }

    return { create, observed, show: (target: Element) => notify([{ target, isIntersecting: true }]) }
  }

  it('reports each section once when it comes into view', () => {
    const track = vi.fn()
    const observer = fakeObserver()
    const root = mount('<section id="a" data-track-section="hero"></section><section id="b" data-track-section="pain"></section>')
    const sections = installSectionTracking(root, track, observer.create as never)

    sections.scan()
    observer.show(document.getElementById('a')!)
    observer.show(document.getElementById('a')!)

    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('section_view', { section: 'hero' })
  })

  it('ignores sections whose name is not in the config', () => {
    const track = vi.fn()
    const observer = fakeObserver()
    const root = mount('<section data-track-section="made_up"></section>')

    installSectionTracking(root, track, observer.create as never).scan()

    expect(observer.observed).toHaveLength(0)
  })

  it('does not report areas that are on screen all the time, such as the navigation', () => {
    const observer = fakeObserver()
    const root = mount('<nav data-track-section="nav"></nav><aside data-track-section="sidebar"></aside>')

    installSectionTracking(root, vi.fn(), observer.create as never).scan()

    expect(observer.observed).toHaveLength(0)
  })

  it('picks up sections added later without reporting the old ones again', () => {
    const track = vi.fn()
    const observer = fakeObserver()
    const root = mount('<section id="a" data-track-section="hero"></section>')
    const sections = installSectionTracking(root, track, observer.create as never)

    sections.scan()
    observer.show(document.getElementById('a')!)
    root.insertAdjacentHTML('beforeend', '<section id="b" data-track-section="demo"></section>')
    sections.scan()
    observer.show(document.getElementById('a')!)
    observer.show(document.getElementById('b')!)

    expect(track.mock.calls).toEqual([
      ['section_view', { section: 'hero' }],
      ['section_view', { section: 'demo' }],
    ])
  })

  it('reports a section again after a reset, for the next page view', () => {
    const track = vi.fn()
    const observer = fakeObserver()
    const root = mount('<section id="a" data-track-section="hero"></section>')
    const sections = installSectionTracking(root, track, observer.create as never)

    sections.scan()
    observer.show(document.getElementById('a')!)
    sections.reset()
    sections.scan()
    observer.show(document.getElementById('a')!)

    expect(track).toHaveBeenCalledTimes(2)
  })

  it('does nothing in a browser without the observer', () => {
    const root = mount('<section data-track-section="hero"></section>')

    expect(() => installSectionTracking(root, vi.fn(), undefined).scan()).not.toThrow()
  })
})
