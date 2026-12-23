import { assertEquals } from 'jsr:@std/assert@1'
import { textToNoteHtml } from './note-html.ts'
import { noteToPlainText } from './telegram-note.ts'

Deno.test('textToNoteHtml keeps paragraphs, line breaks, headings, lists and bold', () => {
  assertEquals(
    textToNoteHtml('# Plan\nFirst\nsecond\n\n**Bold** end\n- a\n* b\n1. one\n2. two\n### Small'),
    '<h2>Plan</h2><p>First<br>second</p><p><strong>Bold</strong> end</p><ul><li><p>a</p></li><li><p>b</p></li></ul><ol><li><p>one</p></li><li><p>two</p></li></ol><h3>Small</h3>',
  )
})

Deno.test('textToNoteHtml writes tags as text', () => {
  assertEquals(textToNoteHtml('<img src=x onerror=alert(1)> & **<b>**'), '<p>&lt;img src=x onerror=alert(1)&gt; &amp; <strong>&lt;b&gt;</strong></p>')
})

Deno.test('a note reads back as it was written', () => {
  assertEquals(noteToPlainText(textToNoteHtml('Agreed:\n- price\n- date'), 1000), 'Agreed:\n• price\n• date')
  assertEquals(textToNoteHtml(' \n '), '')
})
