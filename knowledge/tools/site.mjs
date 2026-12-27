import { readFileSync } from 'node:fs'
import { placeGroups } from './layout.mjs'
import { partsOf, readRelations } from './relations.mjs'
import { createSearch } from './search.mjs'
import { stateOf } from './texts.mjs'

const escapeHtml = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

const inline = (value) =>
  escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')

export const toHtml = (body) => {
  const html = []
  let list = null
  const close = () => {
    if (list) html.push(`</${list}>`)
    list = null
  }

  for (const line of body.split('\n')) {
    const item = /^(-|\d+\.) (.+)$/.exec(line)
    if (item) {
      const kind = item[1] === '-' ? 'ul' : 'ol'
      if (list !== kind) {
        close()
        html.push(`<${kind}>`)
        list = kind
      }
      html.push(`<li>${inline(item[2])}</li>`)
      continue
    }
    close()
    if (line.startsWith('## ')) html.push(`<h2>${inline(line.slice(3))}</h2>`)
    else if (line.trim()) html.push(`<p>${inline(line)}</p>`)
  }
  close()

  return html.join('\n')
}

const asData = (value) => JSON.stringify(value).replaceAll('<', '\\u003c')

const readBeside = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

const readLibrary = () => {
  try {
    return readBeside('../../node_modules/cytoscape/dist/cytoscape.min.js').replaceAll('</script', '<\\/script')
  } catch {
    throw new Error('The graph library is missing. Run: pnpm install')
  }
}

const capital = (word) => word[0].toUpperCase() + word.slice(1)

const chips = (label, items) => (items.length ? `<div><span>${label}</span>${items.join('')}</div>` : '')

const toArticle = (text, texts) => {
  const linkTo = (id) => `<a href="#${escapeHtml(id)}">${escapeHtml(texts.find((item) => item.id === id)?.title ?? id)}</a>`
  const mentioned = texts.filter(({ id, relates }) => relates.includes(text.id) && !text.relates.includes(id)).map(({ id }) => id)
  const code = text.parts.map((part) => `<button type="button" data-part="${escapeHtml(part)}">${escapeHtml(part)}</button>`)
  const sources = text.sources.map((number) => `<a href="https://github.com/fgdgre/planify/pull/${escapeHtml(String(number))}" target="_blank" rel="noopener">PR ${escapeHtml(String(number))}</a>`)

  return `<article id="${escapeHtml(text.id)}" data-area="${escapeHtml(text.area)}"><h3>${escapeHtml(text.title)}</h3><span class="state ${text.state}" data-state="${text.state}"></span>
${text.html.replaceAll('<h2>', '<h4>').replaceAll('</h2>', '</h4>')}
<div class="near">${chips('See also', text.relates.map(linkTo))}${chips('Mentioned in', mentioned.map(linkTo))}${chips('Decided in', sources)}${code.length ? `<details><summary>Code it explains (${code.length})</summary><div>${code.join('')}</div></details>` : ''}</div></article>`
}

export const buildSite = (texts, files) => {
  const areas = [...new Set(texts.map(({ area }) => area))].sort((one, two) => Number(two === 'product') - Number(one === 'product') || one.localeCompare(two))
  const items = texts.map((text) => ({ ...text, state: stateOf(text, files), parts: partsOf(text, files), html: toHtml(text.body) }))
  const inArea = (area) => items.filter((text) => text.area === area)
  const data = {
    areas,
    texts: items.map(({ id, area, title, words, relates, sections, state, parts }) => ({ id, area, title, words, relates, sections, state, parts })),
    relations: readRelations(files),
  }
  const menu = areas.map((area) => `<h2 data-area="${escapeHtml(area)}">${escapeHtml(capital(area))}</h2>${inArea(area).map(({ id, title }) => `<a data-area="${escapeHtml(area)}" href="#${escapeHtml(id)}">${escapeHtml(title)}</a>`).join('')}`).join('')
  const sections = areas.map((area) => `<section class="area" data-area="${escapeHtml(area)}"><h2>${escapeHtml(capital(area))}</h2>${inArea(area).map((text) => toArticle(text, items)).join('')}</section>`).join('')

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Planify knowledge</title><style>${readBeside('./page/style.css')}</style></head>
<body><header><h1><a href="#" onclick="scrollTo({top:0})">Planify knowledge</a></h1><div class="ask"><input type="search" placeholder="Ask or search" aria-label="Ask or search"><div class="found" hidden></div></div><span class="count"></span></header>
<main><section class="map" aria-label="Map of the texts. The same texts follow below as a list."><div id="graph"></div>
<div class="switch"><button id="show-texts" type="button">Texts</button><button id="show-code" type="button">Code</button></div>
<div class="zoom"><button id="closer" type="button" aria-label="Zoom in">+</button><button id="farther" type="button" aria-label="Zoom out">−</button><button id="whole" type="button" aria-label="Show everything" title="Show everything">⤢</button></div><div class="bar"></div></section>
<div class="texts"><nav class="menu" aria-label="All texts">${menu}</nav><div>${sections}</div></div></main>
<button class="up" type="button">Back to the map</button><dialog></dialog>
<script>${readLibrary()}
const DATA=${asData(data)};const createSearch=${createSearch};const placeGroups=${placeGroups};
${readBeside('./page/client.js')}</script></body></html>
`
}
