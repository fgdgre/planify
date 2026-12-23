import { assertEquals } from 'jsr:@std/assert@1'
import { dayBounds, formatDay, formatLocalIso, formatTime, localDate, resolveTimeZone, shiftDate, fromWallClock } from './telegram-time.ts'

Deno.test('resolveTimeZone keeps a known zone and falls back to UTC', () => {
  assertEquals(resolveTimeZone('Europe/Kyiv'), 'Europe/Kyiv')
  assertEquals(resolveTimeZone('Mars/Olympus'), 'UTC')
  assertEquals(resolveTimeZone(''), 'UTC')
  assertEquals(resolveTimeZone(null), 'UTC')
  assertEquals(resolveTimeZone(42), 'UTC')
})

Deno.test('formatTime shows the hour in the given zone, 24-hour', () => {
  assertEquals(formatTime('2026-12-18T12:00:00.000Z', 'Europe/Kyiv'), '14:00')
  assertEquals(formatTime('2026-12-18T12:00:00.000Z', 'Asia/Tokyo'), '21:00')
  assertEquals(formatTime('2026-12-18T22:05:00.000Z', 'UTC'), '22:05')
  assertEquals(formatTime('2026-12-18T22:30:00.000Z', 'Europe/Kyiv'), '00:30')
})

Deno.test('localDate gives the calendar date in the given zone', () => {
  assertEquals(localDate(new Date('2026-12-18T22:30:00.000Z'), 'Europe/Kyiv'), '2026-12-19')
  assertEquals(localDate(new Date('2026-12-18T22:30:00.000Z'), 'America/New_York'), '2026-12-18')
  assertEquals(localDate(new Date('2026-12-18T22:30:00.000Z'), 'UTC'), '2026-12-18')
})

Deno.test('shiftDate moves a date by whole days across month and year ends', () => {
  assertEquals(shiftDate('2026-12-18', 1), '2026-12-19')
  assertEquals(shiftDate('2026-12-31', 1), '2027-01-01')
  assertEquals(shiftDate('2027-03-01', -1), '2027-02-28')
})

Deno.test('formatDay writes the weekday, day and month the same way on every runtime', () => {
  assertEquals(formatDay('2026-12-18'), 'Fri, 18 Dec')
  assertEquals(formatDay('2027-01-01'), 'Fri, 1 Jan')
})

Deno.test('dayBounds gives the real start and end of a local day', () => {
  const kyiv = dayBounds('2026-12-18', 'Europe/Kyiv')
  assertEquals(kyiv.from.toISOString(), '2026-12-17T22:00:00.000Z')
  assertEquals(kyiv.to.toISOString(), '2026-12-18T22:00:00.000Z')

  const newYork = dayBounds('2026-12-18', 'America/New_York')
  assertEquals(newYork.from.toISOString(), '2026-12-18T05:00:00.000Z')
  assertEquals(newYork.to.toISOString(), '2026-12-19T05:00:00.000Z')

  const utc = dayBounds('2026-12-18', 'UTC')
  assertEquals(utc.from.toISOString(), '2026-12-18T00:00:00.000Z')
  assertEquals(utc.to.toISOString(), '2026-12-19T00:00:00.000Z')
})

Deno.test('dayBounds follows the clock change: a 23-hour and a 25-hour day', () => {
  const spring = dayBounds('2026-03-29', 'Europe/Kyiv')
  assertEquals(spring.from.toISOString(), '2026-03-28T22:00:00.000Z')
  assertEquals(spring.to.toISOString(), '2026-03-29T21:00:00.000Z')

  const autumn = dayBounds('2026-10-25', 'Europe/Kyiv')
  assertEquals(autumn.from.toISOString(), '2026-10-24T21:00:00.000Z')
  assertEquals(autumn.to.toISOString(), '2026-10-25T22:00:00.000Z')
})

Deno.test('formatLocalIso keeps the moment and shows the clock of the zone', () => {
  assertEquals(formatLocalIso('2026-12-22T12:00:00.000Z', 'Europe/Warsaw'), '2026-12-22T13:00:00+01:00')
  assertEquals(formatLocalIso('2026-07-01T12:00:00.000Z', 'Europe/Warsaw'), '2026-07-01T14:00:00+02:00')
  assertEquals(formatLocalIso('2026-12-22T02:15:30.000Z', 'America/St_Johns'), '2026-12-21T22:45:30-03:30')
  assertEquals(formatLocalIso('2026-12-22T12:00:00+00:00', 'UTC'), '2026-12-22T12:00:00+00:00')
})

Deno.test('fromWallClock reads the clock of the zone, in winter and in summer', () => {
  assertEquals(fromWallClock('2026-12-24T14:30', 'Europe/Warsaw').toISOString(), '2026-12-24T13:30:00.000Z')
  assertEquals(fromWallClock('2026-07-01T14:30:15', 'America/New_York').toISOString(), '2026-07-01T18:30:15.000Z')
})
