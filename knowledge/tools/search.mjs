export const createSearch = (texts) => {
  const STOP = new Set('a about after all an and any are as at be been before being by can could did do does for from get gets had has have how i if in into is it its let may me much my no not of off on one or other another our out own so some someone something happen happens work works thing kind really still just also much more tell show than that the their them then there these they this to up us use used was we were what when where which who whose why will with without would you your planify'.split(' '))
  const WEIGHTS = { title: 4, words: 4, id: 2, heading: 3, text: 1 }
  const CLEAR = 0.7
  const POSSIBLE = 0.35
  const ENOUGH_WORDS = 2
  const ENOUGH_WEIGHT = 3.5
  const COMMON = 0.8
  const UNKNOWN = 1

  const stem = (word) => {
    const short = word
      .replace(/(ss|us|is)$/, '$1_').replace(/ies$/, 'y').replace(/(ches|shes|xes|sses)$/, (end) => end.slice(0, -2)).replace(/s$/, '').replace(/_$/, '')
      .replace(/(ing|ed)$/, (end, _, at) => (at > 2 ? '' : end))
    return short.replace(/([bdglmnprt])\1$/, '$1').replace(/e$/, '')
  }
  const SAME = new Map(
    Object.entries({
      person: 'user users customer customers client clients people visitor visitors human somebody anyone',
      event: 'meeting meetings appointment appointments call calls',
      invitation: 'invite invites invited',
      cancel: 'cancelled canceled cancellation cancellations',
      delete: 'remove removed removes erase deleted',
      change: 'edit edited edits editing modify modified',
      key: 'token tokens credential credentials',
      protection: 'protect protects protected secure security safe',
      reminder: 'remind reminds reminders',
      assistant: 'ai chatgpt claude agent agents',
      release: 'deploy deploys deployed deployment publish published publishing',
      maximum: 'limit limits quota max many',
    }).flatMap(([word, others]) => others.split(' ').map((other) => [other, word])),
  )
  const wordsOf = (value) =>
    (String(value).toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').match(/[\p{L}\d]+/gu) ?? []).filter((word) => !STOP.has(word)).map((word) => stem(SAME.get(word) ?? word))

  const sections = texts.flatMap((text) =>
    text.sections.map(({ heading, text: body }) => {
      const counts = new Map()
      for (const [field, value] of Object.entries({ title: text.title, words: text.words.join(' '), id: text.id, heading, text: body })) {
        for (const word of wordsOf(value)) counts.set(word, (counts.get(word) ?? 0) + WEIGHTS[field])
      }
      return { id: text.id, title: text.title, heading, text: body, counts, size: wordsOf(body).length + 10 }
    }),
  )
  const averageSize = sections.reduce((sum, { size }) => sum + size, 0) / (sections.length || 1)
  const rarity = (word) => {
    const seen = sections.filter(({ counts }) => counts.has(word)).length
    return seen ? Math.max(COMMON, Math.log(1 + (sections.length - seen + 0.5) / (seen + 0.5))) : UNKNOWN
  }

  return (query, limit = 4) => {
    const words = [...new Set(wordsOf(query))].map((word) => ({ word, weight: rarity(word) }))
    const total = words.reduce((sum, { weight }) => sum + weight, 0)
    if (!total) return []

    const known = new Map()
    for (const { id, counts } of sections) known.set(id, new Set([...(known.get(id) ?? []), ...counts.keys()]))
    const isPossible = ({ id, score, textShare }) => {
      const matched = words.filter(({ word }) => known.get(id).has(word))
      const weight = matched.reduce((sum, item) => sum + item.weight, 0)
      return score > 0 && (textShare >= POSSIBLE || (matched.length >= ENOUGH_WORDS && weight >= ENOUGH_WEIGHT))
    }
    const shareOf = (has) => words.reduce((sum, { word, weight }) => sum + (has(word) ? weight : 0), 0) / total

    const scored = sections.map(({ counts, size, ...section }) => {
      const score = words.reduce((sum, { word, weight }) => {
        const count = counts.get(word) ?? 0
        return sum + (weight * count * 2.2) / (count + 1.2 * (0.4 + (0.6 * size) / averageSize))
      }, 0)
      return { ...section, score, share: shareOf((word) => counts.has(word)), textShare: shareOf((word) => known.get(section.id).has(word)) }
    })
    const taken = new Set()

    return scored
      .map((section) => ({ ...section, score: section.score * (0.5 + section.textShare) }))
      .filter(isPossible)
      .sort((one, two) => two.score - one.score)
      .filter(({ id }) => !taken.has(id) && taken.add(id))
      .slice(0, limit)
      .map((section) => ({ ...section, isClear: section.textShare >= CLEAR }))
  }
}
