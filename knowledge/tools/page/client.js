{
  const COLORS = {
    product: ['#6f5fb8', '#b3a6ee'], calendar: ['#2374d6', '#7db4ff'], notes: ['#c47a00', '#ffc061'], assistants: ['#c23d8f', '#ff8fcb'],
    notifications: ['#d94a3d', '#ff958a'], accounts: ['#0c8f7c', '#5fd9c4'], settings: ['#5c6f8c', '#a9bddb'], landing: ['#4b9a2f', '#9bdc80'], platform: ['#8a5a3b', '#dcae8e'], tech: ['#0a83a8', '#67cdee'],
    widgets: ['#6f5fb8', '#b3a6ee'], features: ['#2374d6', '#7db4ff'], entities: ['#0c8f7c', '#5fd9c4'], functions: ['#c23d8f', '#ff8fcb'], tables: ['#c47a00', '#ffc061'],
  }
  const STATES = { draft: 'Draft, nobody confirmed it yet', current: 'Confirmed for the code as it is now', needs_check: 'Needs a check, the code changed after it was confirmed', replaced: 'Replaced by a newer text' }
  const byId = new Map(DATA.texts.map((text) => [text.id, text]))
  const dark = matchMedia('(prefers-color-scheme:dark)')
  const calm = matchMedia('(prefers-reduced-motion:reduce)')
  const find = (selector) => document.querySelector(selector)
  const colorOf = (group) => (COLORS[group] ?? COLORS.settings)[dark.matches ? 1 : 0]
  const make = (name, props = {}, ...children) => {
    const item = Object.assign(document.createElement(name), props)
    item.append(...children)
    return item
  }

  const capital = (word) => word[0].toUpperCase() + word.slice(1)
  const once = (links) => [...new Map(links.map((pair) => [[...pair].sort().join(' '), pair])).values()]
  const texts = {
    groups: DATA.areas.map((id) => ({ id, title: capital(id), names: DATA.texts.filter(({ area }) => area === id).map(({ id: name }) => name) })),
    links: once(DATA.texts.flatMap(({ id, relates }) => relates.filter((other) => byId.has(other)).map((other) => [id, other]))),
    titleOf: (name) => byId.get(name).title,
  }
  const KINDS = [['widgets', /^widgets\//], ['features', /^features\//], ['entities', /^entities\//], ['functions', /^function:/], ['tables', /^table:/]]
  const partNames = [...new Set(DATA.relations.flatMap(({ from, to }) => [from, to]))]
  const code = {
    groups: KINDS.map(([id, pattern]) => ({ id, title: capital(id), names: partNames.filter((name) => pattern.test(name)) })).filter(({ names }) => names.length),
    links: [],
    titleOf: (name) => name.replace(/^\w+[/:]/, '').replaceAll('_', ' ').replaceAll('-', ' '),
  }
  const drawn = new Set(code.groups.flatMap(({ names }) => names))
  code.links = once(DATA.relations.filter(({ from, how, to }) => drawn.has(from) && drawn.has(to) && how !== 'tested by').map(({ from, to }) => [from, to]))

  let view = texts
  let chosen = ''
  let area = ''
  let graph

  const styleOf = () => {
    const css = getComputedStyle(document.body)
    const ink = css.color
    const wash = getComputedStyle(find('.map')).backgroundColor
    const line = dark.matches ? '#8f87b5' : '#9d95bd'
    return [
      { selector: 'node.group', style: { shape: 'round-rectangle', 'z-index-compare': 'manual', 'corner-radius': 26, width: 'data(width)', height: 'data(height)', 'z-index': 0, 'background-color': 'data(color)', 'background-opacity': dark.matches ? 0.1 : 0.08, 'border-width': 1.5, 'border-color': 'data(color)', 'border-opacity': 0.35, label: 'data(title)', color: 'data(color)', 'font-size': 21, 'font-weight': 700, 'font-family': css.fontFamily, 'text-valign': 'top', 'text-margin-y': 38, 'text-outline-width': 0, events: 'no' } },
      { selector: 'node.item', style: { 'z-index-compare': 'manual', 'z-index': 10, width: 'data(size)', height: 'data(size)', 'background-color': 'data(color)', 'border-width': 3, 'border-color': wash, 'underlay-color': 'data(color)', 'underlay-opacity': 0.22, 'underlay-padding': 7, 'underlay-shape': 'ellipse', label: 'data(title)', color: ink, 'font-family': css.fontFamily, 'font-size': 13.5, 'font-weight': 500, 'text-valign': 'bottom', 'text-margin-y': 9, 'text-wrap': 'wrap', 'text-max-width': 126, 'line-height': 1.2, 'text-outline-color': wash, 'text-outline-width': 2, 'text-outline-opacity': 0.75, 'transition-property': 'opacity, underlay-opacity, underlay-padding', 'transition-duration': 180 } },
      { selector: 'edge', style: { 'z-index': 5, 'z-index-compare': 'manual', width: 1.6, 'curve-style': 'unbundled-bezier', 'control-point-distances': 'data(bend)', 'control-point-weights': 0.5, 'line-color': line, 'line-opacity': 0.38, 'transition-property': 'opacity, line-opacity, width', 'transition-duration': 180 } },
      { selector: '.away', style: { opacity: 0.13 } },
      { selector: 'node.group.away', style: { opacity: 0.45 } },
      { selector: 'edge.near', style: { width: 3, 'line-color': 'data(color)', 'line-opacity': 0.95 } },
      { selector: 'node.item.main', style: { 'underlay-opacity': 0.5, 'underlay-padding': 13, 'font-weight': 700 } },
    ]
  }

  const elementsOf = () => {
    const box = find('#graph').getBoundingClientRect()
    const aspect = Math.max(0.45, Math.min(2.4, box.width / Math.max(1, box.height)))
    const spots = placeGroups(view.groups, view.links, { aspect })
    const degree = new Map()
    for (const pair of view.links) for (const name of pair) degree.set(name, (degree.get(name) ?? 0) + 1)
    const groupOf = new Map(view.groups.flatMap(({ id, names }) => names.map((name) => [name, id])))

    return [
      ...view.groups.map(({ id, title, names }) => {
        const xs = names.map((name) => spots.get(name).x)
        const ys = names.map((name) => spots.get(name).y)
        const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
        return {
          data: { id: `group ${id}`, title, color: colorOf(id), width: right - left + 138 + 48, height: bottom - top + 92 + 48 + 34 },
          position: { x: (left + right) / 2, y: (top + bottom) / 2 - 17 },
          classes: 'group',
          selectable: false,
          grabbable: false,
        }
      }),
      ...[...groupOf].map(([name, group]) => ({
        data: { id: name, group, title: view.titleOf(name), color: colorOf(group), size: Math.min(46, 22 + (degree.get(name) ?? 0) * 2.4) },
        position: { x: spots.get(name).x, y: spots.get(name).y - 14 },
        classes: 'item',
      })),
      ...view.links.map(([source, target], index) => ({
        data: { id: `link ${index}`, source, target, color: colorOf(groupOf.get(source)), bend: (index % 2 ? 1 : -1) * Math.min(60, Math.hypot(spots.get(source).x - spots.get(target).x, spots.get(source).y - spots.get(target).y) * 0.12) },
      })),
    ]
  }

  const mark = (name) => {
    graph.batch(() => {
      graph.elements().removeClass('away near main')
      const boxOf = (group) => graph.getElementById(`group ${group}`)
      const inArea = area ? graph.nodes('.item').filter((node) => node.data('group') === area) : null
      if (name) {
        const node = graph.getElementById(name)
        const near = node.closedNeighborhood()
        const boxes = near.nodes('.item').map((item) => boxOf(item.data('group')))
        graph.elements().not(near).addClass('away')
        for (const box of boxes) box.removeClass('away')
        node.connectedEdges().addClass('near')
        node.addClass('main')
      } else if (inArea) {
        const near = inArea.union(inArea.connectedEdges())
        graph.elements().not(near).not(boxOf(area)).addClass('away')
      }
    })
  }

  const fit = (what = graph.elements(), padding = 16) => {
    const { innerWidth: width } = window
    const target = { fit: { eles: what, padding: width < 700 ? 10 : padding } }
    calm.matches ? graph.fit(what, target.fit.padding) : graph.animate(target, { duration: 420, easing: 'ease-out-cubic' })
  }

  const openPart = (name) => {
    const dialog = find('dialog')
    const list = (title, items) => items.length ? [make('h3', { textContent: title }), make('ul', {}, ...items.map((item) => make('li', {}, item)))] : []
    const partButton = (part) => make('button', { type: 'button', textContent: part, onclick: () => openPart(part) })
    const groups = new Map()
    for (const { from, how, to } of DATA.relations) {
      if (from === name) groups.set(how, [...(groups.get(how) ?? []), to])
      if (to === name) groups.set(`${how} this`, [...(groups.get(`${how} this`) ?? []), from])
    }
    dialog.replaceChildren(
      make('h2', { textContent: name }),
      ...list('Explained in', DATA.texts.filter(({ parts }) => parts.includes(name)).map(({ id, title }) => make('a', { href: `#${id}`, textContent: title, onclick: () => dialog.close() }))),
      ...[...groups].flatMap(([how, parts]) => list(capital(how), parts.map(partButton))),
      make('form', { method: 'dialog' }, make('button', { textContent: 'Close' })),
    )
    if (!dialog.open) dialog.showModal()
  }

  const drawGraph = () => {
    graph?.destroy()
    graph = cytoscape({ container: find('#graph'), elements: elementsOf(), style: styleOf(), layout: { name: 'preset', padding: 30 }, minZoom: 0.2, maxZoom: 2.2, userZoomingEnabled: matchMedia('(pointer:coarse)').matches, boxSelectionEnabled: false, autoungrabify: false })
    graph.on('tap', 'node.item', ({ target }) => {
      if (view === code) return openPart(target.id())
      if (location.hash === `#${target.id()}`) return showText(target.id())
      location.hash = target.id()
    })
    graph.on('tap', ({ target }) => { if (target === graph) choose('') })
    graph.on('mouseover', 'node.item', ({ target }) => { mark(target.id()); find('#graph').style.cursor = 'pointer' })
    graph.on('mouseout', 'node.item', () => { mark(view === texts ? chosen : ''); find('#graph').style.cursor = '' })
    mark(view === texts ? chosen : '')
    fit()
  }

  const drawChips = () => {
    find('.bar').replaceChildren(...view.groups.map(({ id, title }) => {
      const chip = make('button', { type: 'button', className: 'chip', onclick: () => {
        area = area === id ? '' : id
        drawChips()
        mark('')
        fit(area ? graph.getElementById(`group ${area}`) : undefined, 90)
      } }, make('i'), title)
      chip.style.setProperty('--c', colorOf(id))
      chip.setAttribute('aria-pressed', String(area === id))
      return chip
    }))
  }

  const setView = (next) => {
    view = next
    area = ''
    find('#show-texts').setAttribute('aria-pressed', String(view === texts))
    find('#show-code').setAttribute('aria-pressed', String(view === code))
    drawChips()
    drawGraph()
  }

  const choose = (id) => {
    chosen = id
    for (const item of document.querySelectorAll('article')) item.classList.toggle('chosen', item.id === id)
    if (view === texts && graph) mark(id)
  }

  const showText = (id) => {
    choose(id)
    document.getElementById(id)?.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' })
  }

  const search = createSearch(DATA.texts)
  const box = find('.ask input')
  const found = find('.found')
  const ask = () => {
    const words = box.value.trim()
    found.hidden = !words
    if (!words) return
    const results = search(words, 8)
    const heading = results.some(({ isClear }) => isClear) ? 'Found' : results.length ? 'Not sure, but these are close' : 'No text answers this. Try other words.'
    found.replaceChildren(make('p', { textContent: heading }), ...results.map(({ id, title, heading: section, text }) => {
      const plain = text.replace(/[*`]|^- /gm, '')
      return make('a', { href: `#${id}`, onclick: () => { found.hidden = true; showText(id) } }, make('b', { textContent: title }), section ? ` / ${section}` : '', make('span', { textContent: plain.length > 150 ? `${plain.slice(0, 150)}…` : plain }))
    }))
  }

  const paint = () => {
    for (const item of document.querySelectorAll('[data-area]')) item.style.setProperty('--c', colorOf(item.dataset.area))
  }

  const start = () => {
    paint()
    for (const item of document.querySelectorAll('.state')) item.textContent = STATES[item.dataset.state]
    for (const item of document.querySelectorAll('button[data-part]')) item.onclick = () => openPart(item.dataset.part)
    const waiting = DATA.texts.filter(({ state }) => state !== 'current' && state !== 'replaced').length
    find('.count').textContent = `${DATA.texts.length} texts, ${waiting ? `${waiting} not confirmed yet` : 'all confirmed'}`

    setView(texts)
    find('#show-texts').onclick = () => setView(texts)
    find('#show-code').onclick = () => setView(code)
    find('#closer').onclick = () => graph.animate({ zoom: { level: graph.zoom() * 1.3, renderedPosition: { x: graph.width() / 2, y: graph.height() / 2 } } }, { duration: 160 })
    find('#farther').onclick = () => graph.animate({ zoom: { level: graph.zoom() / 1.3, renderedPosition: { x: graph.width() / 2, y: graph.height() / 2 } } }, { duration: 160 })
    find('#whole').onclick = () => { area = ''; drawChips(); choose(''); fit() }
    find('#graph').addEventListener('wheel', (event) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const { left, top } = find('#graph').getBoundingClientRect()
      graph.zoom({ level: graph.zoom() * Math.exp(-event.deltaY * 0.01), renderedPosition: { x: event.clientX - left, y: event.clientY - top } })
    }, { passive: false })

    box.oninput = ask
    box.onfocus = ask
    addEventListener('keydown', ({ key }) => { if (key === 'Escape') found.hidden = true })
    addEventListener('pointerdown', ({ target }) => { if (!find('.ask').contains(target)) found.hidden = true })
    find('.up').onclick = () => {
      history.replaceState(null, '', location.pathname + location.search)
      scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' })
    }
    new IntersectionObserver(([map]) => find('.up').classList.toggle('on', !map.isIntersecting)).observe(find('.map'))

    const links = new Map([...document.querySelectorAll('.menu a')].map((link) => [link.hash.slice(1), link]))
    const watcher = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue
        for (const link of links.values()) link.removeAttribute('aria-current')
        links.get(target.id)?.setAttribute('aria-current', 'true')
        const link = links.get(target.id)
        if (link) find('.menu').scrollTo({ top: link.offsetTop - find('.menu').clientHeight / 2 })
      }
    }, { rootMargin: '-90px 0px -70% 0px' })
    for (const item of document.querySelectorAll('article')) watcher.observe(item)

    const follow = () => {
      const name = decodeURIComponent(location.hash.slice(1))
      if (byId.has(name)) showText(name)
      else if (name) openPart(name)
    }
    addEventListener('hashchange', follow)
    follow()

    let width = innerWidth
    let timer
    addEventListener('resize', () => {
      if (innerWidth === width) return
      width = innerWidth
      clearTimeout(timer)
      timer = setTimeout(drawGraph, 200)
    })
    dark.addEventListener('change', () => { paint(); drawChips(); drawGraph() })
  }

  start()
}
