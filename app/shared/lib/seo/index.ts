export const SITE_NAME = 'Planify'
export const SITE_URL = 'https://planiifyy.netlify.app'
export const OG_IMAGE = { path: '/og/planify-og.png', width: 1200, height: 630, alt: 'Planify: every Google Calendar on one grid, with notes attached to meetings' }

export type JsonLd = Record<string, unknown>

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).toString()

export const pageUrl = (path: string) => absoluteUrl(path.endsWith('/') ? path : `${path}/`)

export const ORGANIZATION_ID = `${SITE_URL}/#organization`
export const WEBSITE_ID = `${SITE_URL}/#website`
export const APP_ID = `${SITE_URL}/#app`

export function breadcrumbJsonLd(items: { name: string; path: string }[]): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: pageUrl(item.path),
    })),
  }
}

export function faqJsonLd(faqs: { question: string; answer: string }[]): JsonLd {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  }
}

export function useMarketingSeo(options: {
  title: string
  description: string
  path: string
  type?: 'website' | 'article'
  jsonLd?: JsonLd[]
}) {
  const url = pageUrl(options.path)
  const image = absoluteUrl(OG_IMAGE.path)

  useSeoMeta({
    title: options.title,
    description: options.description,
    ogTitle: options.title,
    ogDescription: options.description,
    ogType: options.type ?? 'website',
    ogUrl: url,
    ogSiteName: SITE_NAME,
    ogLocale: 'en_US',
    ogImage: image,
    ogImageWidth: OG_IMAGE.width,
    ogImageHeight: OG_IMAGE.height,
    ogImageAlt: OG_IMAGE.alt,
    twitterCard: 'summary_large_image',
    twitterTitle: options.title,
    twitterDescription: options.description,
    twitterImage: image,
    twitterImageAlt: OG_IMAGE.alt,
    robots: 'index, follow, max-image-preview:large',
  })

  useHead({
    link: [{ rel: 'canonical', href: url }],
    script: options.jsonLd?.length
      ? [{
          type: 'application/ld+json',
          innerHTML: JSON.stringify({ '@context': 'https://schema.org', '@graph': options.jsonLd }),
        }]
      : [],
  })
}
