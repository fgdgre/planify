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

const STYLE = `
:root{--ink:#24203a;--soft:#6d6885;--line:#e4e1ee;--paper:#fff;--wash:#f7f6fb;--brand:#7668b8;--check:#a35a00;--draft:#5d6b7a}
@media(prefers-color-scheme:dark){:root{--ink:#eceaf5;--soft:#a5a0bd;--line:#37334d;--paper:#1c1929;--wash:#242034;--brand:#ab9fe4;--check:#f0b061;--draft:#a9b6c4}}
*{box-sizing:border-box}body{margin:0;color:var(--ink);background:var(--paper);font:16px/1.6 system-ui,sans-serif}
button,input{font:inherit;color:inherit}a{color:var(--brand)}
.shell{display:grid;grid-template-columns:290px minmax(0,1fr);min-height:100vh}
nav{border-right:1px solid var(--line);background:var(--wash);padding:20px 14px;position:sticky;top:0;height:100vh;overflow:auto}
nav h1{font-size:17px;margin:0 6px 12px}nav h2{font-size:13px;color:var(--soft);margin:18px 6px 4px;font-weight:600}
nav a{display:block;padding:5px 8px;border-radius:6px;color:inherit;text-decoration:none;font-size:15px}
nav a:hover{background:var(--line)}nav a[aria-current=page]{background:var(--brand);color:var(--paper)}
input{width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:8px;background:var(--paper)}
:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
main{padding:34px 40px 70px;max-width:960px;min-width:0}main h1{font-size:30px;line-height:1.2;margin:6px 0 10px;text-wrap:balance}
main h2{font-size:19px;margin:30px 0 6px}p,ul,ol{margin:0 0 14px}li{margin:3px 0}
code{background:var(--wash);border:1px solid var(--line);border-radius:4px;padding:1px 5px;font-size:.88em;overflow-wrap:anywhere}
.state{font-size:14px;color:var(--draft)}.state.needs_check{color:var(--check);font-weight:600}
.lead{color:var(--soft)}.near{border-top:1px solid var(--line);margin-top:36px;padding-top:6px}
.near li{list-style:none}.near ul{padding:0}.hit{display:block;padding:14px 0;border-bottom:1px solid var(--line);color:inherit;text-decoration:none}
.hit b{color:var(--brand)}svg{width:100%;height:auto;display:block;border:1px solid var(--line);border-radius:10px;background:var(--wash);margin:12px 0}
svg text{fill:var(--ink);font-size:13px;stroke:var(--wash);stroke-width:4px;paint-order:stroke}svg path{stroke:var(--soft);stroke-opacity:.28;fill:none}svg path.on{stroke:var(--brand);stroke-opacity:1;stroke-width:2}svg .head{fill:var(--soft);font-weight:600}svg circle{fill:var(--soft)}svg .text circle{fill:var(--brand)}
svg g{cursor:pointer}svg g:hover text,svg g:focus text{text-decoration:underline}.map{overflow-x:auto}.map svg{min-width:700px}
@media(max-width:760px){.shell{display:block}nav{position:static;height:auto;border:0;border-bottom:1px solid var(--line)}nav .all{display:none}nav .all.open{display:block}main{padding:22px 18px 50px}}
@media(min-width:761px){#more{display:none}}#more{margin-top:10px;background:none;border:1px solid var(--line);border-radius:8px;padding:7px 12px}
`

const run = () => {
  const LABEL = { draft: 'Draft. Nobody confirmed it yet.', current: 'Confirmed for the code as it is now.', needs_check: 'Needs a check. The code changed after it was confirmed.', replaced: 'Replaced by a newer text.' }
  const byId = new Map(DATA.texts.map((text) => [text.id, text]))
  const main = document.querySelector('main')
  const box = document.querySelector('input')
  const search = createSearch(DATA.texts)
  const make = (name, props = {}, ...children) => {
    const item = Object.assign(document.createElement(name), props)
    item.append(...children)
    return item
  }
  const linkTo = (id) => make('a', { href: `#${id}`, textContent: byId.get(id)?.title ?? id })
  const SVG = 'http://www.w3.org/2000/svg'
  const draw = (name, attributes) => {
    const item = document.createElementNS(SVG, name)
    for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value)
    return item
  }

  const ROW = 27
  const showMap = (columns, edges) => {
    const left = 48
    const width = 930
    const step = (width - left) / columns.length
    const spots = new Map()
    const heads = []

    columns.forEach((groups, column) => {
      let y = 26
      for (const { title, names } of groups) {
        heads.push({ title, x: left + column * step - 6, y })
        y += ROW
        for (const name of names) {
          spots.set(name, { name, x: left + column * step, y })
          y += ROW
        }
        y += 14
      }
    })

    const height = Math.max(...[...spots.values()].map(({ y }) => y)) + 24
    const picture = draw('svg', { viewBox: `0 0 ${width} ${height}`, role: 'group', 'aria-label': 'Map of relations' })
    const lines = edges
      .filter(([from, to]) => spots.has(from) && spots.has(to) && from !== to)
      .map(([from, to]) => {
        const one = spots.get(from)
        const two = spots.get(to)
        const bend = one.x === two.x ? -16 - Math.min(40, Math.abs(one.y - two.y) / 6) : 0
        const middle = (one.x + two.x) / 2 + bend
        const line = draw('path', { d: `M${one.x} ${one.y - 4}C${middle} ${one.y - 4} ${middle} ${two.y - 4} ${two.x} ${two.y - 4}` })
        picture.append(line)
        return { from, to, line }
      })
    for (const { title, x, y } of heads) {
      const head = draw('text', { x, y, class: 'head' })
      head.textContent = title
      picture.append(head)
    }
    for (const { name, x, y } of spots.values()) {
      const text = byId.get(name)
      const title = text?.title ?? name.replace(/^(migration:\d{8})\d+_/, 'migration: ').replaceAll('_', ' ')
      const longest = Math.floor((step - 40) / 7)
      const group = draw('g', { tabindex: 0, role: 'link', class: text ? 'text' : 'code' })
      const label = draw('text', { x: x + 12, y })
      label.textContent = title.length > longest ? `${title.slice(0, longest - 1)}…` : title
      group.append(draw('circle', { cx: x, cy: y - 4, r: text ? 6 : 4 }), label)
      const mark = (on) => {
        for (const { from, to, line } of lines) if (from === name || to === name) line.classList.toggle('on', on)
      }
      const open = () => { location.hash = name }
      group.addEventListener('pointerenter', () => mark(true))
      group.addEventListener('pointerleave', () => mark(false))
      group.addEventListener('focus', () => mark(true))
      group.addEventListener('blur', () => mark(false))
      group.addEventListener('click', open)
      group.addEventListener('keydown', (event) => { if (event.key === 'Enter') open() })
      picture.append(group)
    }
    return make('div', { className: 'map' }, picture)
  }

  const nearOf = (id) => {
    const text = byId.get(id)
    const found = [
      ...text.relates.map((other) => ['See also', other]),
      ...DATA.texts.filter(({ relates }) => relates.includes(id) && !text.relates.includes(`${id}`)).filter((other) => !text.relates.includes(other.id)).map((other) => ['Mentioned in', other.id]),
      ...text.parts.map((part) => ['Code', part]),
    ]
    return found
  }

  const showText = (text) => {
    const page = make('article', { innerHTML: text.html })
    const near = nearOf(text.id)
    const others = [...new Set(near.map(([, name]) => name))]
    const known = others.filter((name) => byId.has(name))
    const code = others.filter((name) => !byId.has(name)).slice(0, 12)
    const used = [...new Set(DATA.relations.filter(({ from, how, to }) => code.includes(from) && how !== 'tested by' && how !== 'imports' && !code.includes(to)).map(({ to }) => to))].slice(0, 12)
    const edges = [...known, ...code].map((name) => [text.id, name])
    for (const { from, to } of DATA.relations) if (code.includes(from) && (used.includes(to) || code.includes(to))) edges.push([from, to])
    const columns = [
      [{ title: 'This text', names: [text.id] }, { title: 'Other texts', names: known }],
      [{ title: 'Code it explains', names: code }],
      [{ title: 'What that code uses', names: used }],
    ].map((groups) => groups.filter(({ names }) => names.length)).filter((groups) => groups.length)
    const list = make('ul')
    for (const [how, name] of near) list.append(make('li', {}, `${how}: `, linkTo(name)))
    if (text.sources.length) {
      const sources = make('li', {}, 'Decided in: ')
      text.sources.forEach((number, at) => sources.append(at ? ', ' : '', make('a', { href: `https://github.com/fgdgre/planify/pull/${number}`, textContent: `PR ${number}`, target: '_blank', rel: 'noopener' })))
      list.append(sources)
    }
    main.replaceChildren(
      make('div', { className: `state ${text.state}`, textContent: LABEL[text.state] }),
      make('h1', { textContent: text.title }),
      page,
      make('section', { className: 'near' }, make('h2', { textContent: 'What it touches' }), edges.length ? showMap(columns, edges) : '', list),
    )
  }

  const showPart = (name) => {
    const list = make('ul')
    for (const { id, parts } of DATA.texts) if (parts.includes(name)) list.append(make('li', {}, 'Explained in: ', linkTo(id)))
    for (const { from, how, to } of DATA.relations) {
      if (from === name) list.append(make('li', {}, `${how}: `, linkTo(to)))
      if (to === name) list.append(make('li', {}, linkTo(from), ` ${how} this`))
    }
    main.replaceChildren(
      make('div', { className: 'state', textContent: 'Read from the code' }),
      make('h1', { textContent: name }),
      make('section', { className: 'near' }, list.children.length ? list : make('p', { textContent: 'Nothing is known about this.' })),
    )
  }

  const areaColumns = () => {
    const areas = [...new Set(DATA.texts.map(({ id }) => id.split('.')[0]))]
      .map((area) => ({ title: area[0].toUpperCase() + area.slice(1), names: DATA.texts.filter(({ id }) => id.startsWith(`${area}.`)).map(({ id }) => id) }))
      .sort((one, two) => two.names.length - one.names.length)
    const columns = [[], [], []]
    const rows = (groups) => groups.reduce((sum, { names }) => sum + names.length + 1.5, 0)
    for (const area of areas) columns.reduce((best, column) => (rows(column) < rows(best) ? column : best)).push(area)
    return columns
  }

  const showHome = () => {
    const waiting = DATA.texts.filter(({ state }) => state !== 'current' && state !== 'replaced').length
    main.replaceChildren(
      make('h1', { textContent: 'What we know about Planify' }),
      make('p', { className: 'lead', textContent: `${DATA.texts.length} texts, ${waiting} wait for a person to confirm them. Ask in the search, or open a point on the map.` }),
      showMap(areaColumns(), DATA.texts.flatMap(({ id, relates }) => relates.map((other) => [id, other]))),
    )
  }

  const showFound = (query) => {
    const found = search(query, 8)
    const results = found.map(({ id, title, heading, text }) =>
      make('a', { className: 'hit', href: `#${id}` }, make('b', { textContent: title }), heading ? ` / ${heading}` : '', make('div', { textContent: text.replace(/[*`]/g, '').slice(0, 220) + (text.length > 220 ? '…' : '') })))
    main.replaceChildren(make('h1', { textContent: found.some(({ isClear }) => isClear) ? 'Found' : found.length ? 'Not sure, but these are close' : 'Not found' }), ...(found.length ? results : [make('p', { textContent: 'No text answers this. Try other words.' })]))
  }

  const show = () => {
    const name = decodeURIComponent(location.hash.slice(1))
    if (box.value.trim()) showFound(box.value)
    else if (byId.has(name)) showText(byId.get(name))
    else if (name) showPart(name)
    else showHome()
    for (const link of document.querySelectorAll('nav a')) {
      if (name && link.hash.slice(1) === name && !box.value.trim()) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
  }

  document.querySelector('#more').addEventListener('click', () => document.querySelector('.all').classList.toggle('open'))
  box.addEventListener('input', show)
  addEventListener('hashchange', () => {
    box.value = ''
    document.querySelector('.all').classList.remove('open')
    show()
    scrollTo(0, 0)
  })
  show()
}

export const buildSite = (texts, files) => {
  const data = {
    texts: texts.map((text) => ({
      id: text.id,
      title: text.title,
      words: text.words,
      relates: text.relates,
      sources: text.sources,
      sections: text.sections,
      state: stateOf(text, files),
      parts: partsOf(text, files),
      html: toHtml(text.body),
    })),
    relations: readRelations(files),
  }
  const areas = Map.groupBy ? Map.groupBy(texts, ({ area }) => area) : new Map([...new Set(texts.map(({ area }) => area))].map((area) => [area, texts.filter((text) => text.area === area)]))
  const menu = [...areas]
    .sort(([one], [two]) => Number(two === 'product') - Number(one === 'product') || one.localeCompare(two))
    .map(([area, items]) => `<h2>${escapeHtml(area[0].toUpperCase() + area.slice(1))}</h2>${items.map(({ id, title }) => `<a href="#${id}">${escapeHtml(title)}</a>`).join('')}`)
    .join('')

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Planify knowledge</title><style>${STYLE}</style></head>
<body><div class="shell"><nav><h1><a href="#">Planify knowledge</a></h1><input type="search" placeholder="Ask or search" aria-label="Ask or search"><button id="more" type="button">All texts</button><div class="all">${menu}</div></nav><main></main></div>
<script>const DATA=${asData(data)};const createSearch=${createSearch};(${run})()</script></body></html>
`
}
