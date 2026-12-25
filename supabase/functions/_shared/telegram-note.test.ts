import { assertEquals } from 'jsr:@std/assert@1'
import { noteToPlainText, noteToTelegramHtml, stripTags } from './telegram-note.ts'

const convert = (html: string, length = 600) => noteToTelegramHtml(html, length)

Deno.test('text styles from the editor become the Telegram ones', () => {
  assertEquals(
    convert('<p><strong>Bold</strong> <em>italic</em> <u>under</u> <s>gone</s> <code>x = 1</code></p>'),
    '<b>Bold</b> <i>italic</i> <u>under</u> <s>gone</s> <code>x = 1</code>',
  )
})

Deno.test('paragraphs, line breaks and empty paragraphs become lines', () => {
  assertEquals(convert('<p>One</p><p>Two<br>Three</p><p></p><p>Four</p>'), 'One\nTwo\nThree\n\nFour')
})

Deno.test('headings are bold lines, also when they hold bold text', () => {
  assertEquals(convert('<h2>Plan <strong>A</strong></h2><p>Go</p>'), '<b>Plan A</b>\nGo')
})

Deno.test('lists keep their marks, numbers and nesting', () => {
  assertEquals(
    convert('<ul><li><p>Milk</p></li><li><p><strong>Tea</strong></p><ul><li><p>Green</p></li></ul></li></ul><ol start="3"><li><p>A</p></li><li><p>B</p></li></ol>'),
    '• Milk\n• <b>Tea</b>\n   • Green\n3. A\n4. B',
  )
})

Deno.test('quotes and code blocks are kept, with the spaces inside code', () => {
  assertEquals(convert('<p>Said:</p><blockquote><p>Be on time</p></blockquote><p>End</p>'), 'Said:\n<blockquote>Be on time</blockquote>\nEnd')
  assertEquals(convert('<pre><code class="language-js">if (a &lt; b) {\n  go()\n}</code></pre>'), '<pre>if (a &lt; b) {\n  go()\n}</pre>')
})

Deno.test('links keep a web address and lose anything else', () => {
  assertEquals(
    convert('<p><a target="_blank" rel="noopener" href="https://a.example/?x=1&amp;y=2">Doc</a></p>'),
    '<a href="https://a.example/?x=1&amp;y=2">Doc</a>',
  )
  for (const href of ['javascript:alert(1)', 'tg://resolve?domain=x', 'data:text/html,x', '/local', '']) {
    assertEquals(convert(`<p><a href="${href}">Doc</a></p>`), 'Doc', href)
  }
})

Deno.test('a quote inside a link address cannot leave the attribute', () => {
  assertEquals(convert('<a href="https://a.example/&quot;&gt;&lt;b&gt;x">Doc</a>'), '<a href="https://a.example/%22%3E%3Cb%3Ex">Doc</a>')
})

Deno.test('special characters are shown once, not as codes', () => {
  assertEquals(convert('<p>Q&amp;A&nbsp;&lt;b&gt; &quot;hi&quot; &#39;x&#39; &#x1F600;</p>'), 'Q&amp;A &lt;b&gt; "hi" \'x\' 😀')
  assertEquals(stripTags(convert('<p>Q&amp;A</p>')), 'Q&amp;A')
})

Deno.test('unknown tags are dropped and broken markup still gives balanced tags', () => {
  assertEquals(convert('<div onclick="x()"><img src="y"><span>Hi</span></div><!-- note -->'), 'Hi')
  assertEquals(convert('<strong>a<em>b</strong>c</em>'), '<b>a<i>b</i></b>c')
  assertEquals(convert('<p><strong>never closed'), '<b>never closed</b>')
  assertEquals(convert('</p></strong>text <'), 'text &lt;')
  assertEquals(convert('<blockquote>a<blockquote>b</blockquote></blockquote>'), '<blockquote>a\nb</blockquote>')
})

Deno.test('nothing to show gives an empty text', () => {
  for (const empty of ['', '<p></p>', '<p><strong> </strong></p>', '<ul><li><p></p></li></ul>', null]) {
    assertEquals(noteToTelegramHtml(empty, 600), '', String(empty))
  }
})

Deno.test('a long note is cut by what people see, with every tag closed', () => {
  assertEquals(convert('<p><strong>abcdef</strong></p><p>next</p>', 4), '<b>abcd…</b>')
  assertEquals(convert('<p><strong>abcd</strong></p><p>next</p>', 4), '<b>abcd</b>…')
  assertEquals(convert('<p>ab😀cd</p>', 3), 'ab…')
  assertEquals(convert('<p>abcd</p>', 4), 'abcd')
})

Deno.test('a huge hostile note is handled quickly', () => {
  const started = performance.now()
  convert('<a "'.repeat(200_000))
  convert('<b>'.repeat(200_000))
  assertEquals(performance.now() - started < 500, true)
})

Deno.test('noteToPlainText keeps lines and bullets and drops the markup', () => {
  assertEquals(
    noteToPlainText('<h2>Plan</h2><p>Q&amp;A &lt;now&gt; <strong>bold</strong></p><ul><li><p>one</p></li><li><p>two</p></li></ul>', 1000),
    'Plan\nQ&A <now> bold\n• one\n• two',
  )
  assertEquals(noteToPlainText(null, 1000), '')
})

Deno.test('a crafted note does not freeze the parser', () => {
  const crafted = ['<a ', '<a "', "<a '", '<!--', '<', '<a b="', '</', '<a href=\'"', '<ul><li>', '&#', '<p ', '<a "x"']
  for (const piece of crafted) {
    const source = piece.repeat(Math.floor(200_000 / piece.length))
    const started = performance.now()
    noteToPlainText(source, 20_000)
    noteToTelegramHtml(source, 1000)
    stripTags(source)
    assertEquals([piece, performance.now() - started < 700], [piece, true])
  }
})

Deno.test('a tag keeps working with quoted signs and an unfinished comment hides the rest', () => {
  assertEquals(noteToPlainText('<p title="a > b < c">one</p><p>two</p>', 100), 'one\ntwo')
  assertEquals(noteToPlainText('<p>one</p><!-- note <b>x</b> --><p>two</p><!-- open <p>three</p>', 100), 'one\ntwo')
})
