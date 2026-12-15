import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ROUTES } from '@shared/constants/routes'
import { SITE_URL, absoluteUrl, breadcrumbJsonLd, pageUrl } from '@shared/lib/seo'

const PUBLIC_DIR = resolve(__dirname, '../../public')
const INDEXED_ROUTES = [
  ROUTES.LANDING,
  ROUTES.GUIDE_MERGE_GOOGLE_CALENDARS,
  ROUTES.FEATURE_MEETING_NOTES,
  ROUTES.FEATURE_CHANGE_NOTIFICATIONS,
  ROUTES.FOR_FREELANCERS,
  ROUTES.PRIVACY_POLICY,
  ROUTES.TERMS_OF_SERVICE,
]

describe('pageUrl', () => {
  it('keeps the home page as the bare origin with a slash', () => {
    expect(pageUrl('/')).toBe(`${SITE_URL}/`)
  })

  it('gives every other page the trailing slash the host serves it under', () => {
    expect(pageUrl('/guides/merge-google-calendars')).toBe(`${SITE_URL}/guides/merge-google-calendars/`)
    expect(pageUrl('/privacy-policy')).toBe(`${SITE_URL}/privacy-policy/`)
  })

  it('does not double a slash that is already there', () => {
    expect(pageUrl('/for/freelancers/')).toBe(`${SITE_URL}/for/freelancers/`)
  })

  it('leaves file URLs alone', () => {
    expect(absoluteUrl('/og/planify-og.png')).toBe(`${SITE_URL}/og/planify-og.png`)
  })
})

describe('breadcrumbJsonLd', () => {
  it('points each crumb at the URL the page is served under', () => {
    const crumbs = breadcrumbJsonLd([
      { name: 'Planify', path: ROUTES.LANDING },
      { name: 'Meeting notes', path: ROUTES.FEATURE_MEETING_NOTES },
    ]) as { itemListElement: { item: string }[] }

    expect(crumbs.itemListElement.map((crumb) => crumb.item)).toEqual([`${SITE_URL}/`, `${SITE_URL}/features/meeting-notes/`])
  })
})

describe('sitemap.xml', () => {
  const locations = [...readFileSync(resolve(PUBLIC_DIR, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])

  it('lists exactly the indexed pages, each under its canonical URL', () => {
    expect(locations).toEqual(INDEXED_ROUTES.map(pageUrl))
  })
})

describe('llms.txt', () => {
  const links = [...readFileSync(resolve(PUBLIC_DIR, 'llms.txt'), 'utf8').matchAll(/\]\((https:\/\/planiifyy\.netlify\.app[^)]*)\)/g)].map((match) => match[1])

  it('links every indexed page under its canonical URL', () => {
    expect(links).toEqual(expect.arrayContaining(INDEXED_ROUTES.map(pageUrl)))
  })

  it('has no page link that would redirect', () => {
    const pages = links.filter((link) => !/\.[a-z0-9]+$/i.test(new URL(link).pathname))
    expect(pages.filter((link) => !link.endsWith('/'))).toEqual([])
  })
})
