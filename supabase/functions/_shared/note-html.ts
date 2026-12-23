const HEADING = /^(#{1,3})\s+(.+)$/
const BULLET = /^\s*[-*•]\s+(.+)$/
const NUMBERED = /^\s*\d{1,6}[.)]\s+(.+)$/

const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

const inline = (text: string) => escapeHtml(text.trim()).replace(/\*\*(\S(?:.*?\S)?)\*\*/g, '<strong>$1</strong>')

export function textToNoteHtml(text: string): string {
  let html = ''
  let paragraph: string[] = []
  let items: string[] = []
  let list: 'ul' | 'ol' | null = null

  const closeParagraph = () => {
    if (paragraph.length) html += `<p>${paragraph.join('<br>')}</p>`
    paragraph = []
  }

  const closeList = () => {
    if (list) html += `<${list}>${items.map((item) => `<li><p>${item}</p></li>`).join('')}</${list}>`
    items = []
    list = null
  }

  const addItem = (kind: 'ul' | 'ol', item: string) => {
    closeParagraph()
    if (list !== kind) closeList()
    list = kind
    items.push(inline(item))
  }

  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const heading = HEADING.exec(line)
    const bullet = BULLET.exec(line)
    const numbered = NUMBERED.exec(line)

    if (heading) {
      closeParagraph()
      closeList()
      const tag = heading[1]!.length === 3 ? 'h3' : 'h2'
      html += `<${tag}>${inline(heading[2]!)}</${tag}>`
    } else if (bullet) addItem('ul', bullet[1]!)
    else if (numbered) addItem('ol', numbered[1]!)
    else {
      closeList()
      if (line.trim()) paragraph.push(inline(line))
      else closeParagraph()
    }
  }

  closeParagraph()
  closeList()

  return html
}
