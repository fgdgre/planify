import { describe, expect, it } from 'vitest'
import { calendarColor, dotColors, EVENT_PALETTE, eventColor, lookAlike, readableColor } from '@entities/calendar/constants/colors'

const channels = (color: string) => color.match(/[\d.]+/g)!.map(Number)
const light = ([r, g, b]: number[]) => [r!, g!, b!].map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0)
const contrast = (one: number[], two: number[]) => {
  const [bright, dark] = [light(one), light(two)].sort((a, b) => b - a) as [number, number]
  return (bright + 0.05) / (dark + 0.05)
}

describe('one color for each account', () => {
  it.each([...EVENT_PALETTE.map(({ hex }) => hex), '#ffff00', '#ffffff', '#000000'])('%s gives text that can be read on its background', (hex) => {
    const { container, onContainer } = eventColor(hex).lightColors
    const [r, g, b, a] = channels(container)
    const onWhite = [r!, g!, b!].map((channel) => channel * a! + 255 * (1 - a!))

    expect(contrast(onWhite, channels(onContainer))).toBeGreaterThan(4.5)
  })

  it('stores no color name, because a name would become the name of the account', () => {
    expect(eventColor('#2f78e0')).toMatchObject({ colorName: '', lightColors: { main: 'rgb(47, 120, 224)' } })
  })

  it('knows when two colors look the same', () => {
    expect(lookAlike('rgb(47, 120, 224)', 'rgb(50, 118, 230)')).toBe(true)
    EVENT_PALETTE.forEach((one, i) => EVENT_PALETTE.slice(i + 1).forEach((two) => {
      expect(lookAlike(eventColor(one.hex).lightColors.main, eventColor(two.hex).lightColors.main)).toBe(false)
    }))
  })
})

describe('colors saved before', () => {
  it('get a readable text, their main color stays', () => {
    const saved = { colorName: 'Work', lightColors: { main: 'rgb(255, 0, 0)', container: 'rgba(255, 0, 0, 0.2)', onContainer: 'rgb(255, 0, 0)' } }

    expect(readableColor(saved)).toEqual({ colorName: 'Work', lightColors: eventColor('#ff0000').lightColors })
  })
})

describe('colors on the screen', () => {
  it('two accounts with the same old name keep their own colors', () => {
    const saved = (main: string) => ({ ...eventColor('#ffffff'), colorName: 'blue', lightColors: { ...eventColor('#ffffff').lightColors, main } })
    const [pink, black] = [calendarColor('id-1', saved('rgb(201, 63, 131)')), calendarColor('id-2', saved('rgb(0, 0, 0)'))]

    expect([pink.colorName, black.colorName]).toEqual(['id-1', 'id-2'])
    expect(black.lightColors).toEqual(eventColor('#000000').lightColors)
  })

  it('black looks black and not gray, dark colors keep their tint', () => {
    expect(eventColor('#000000').lightColors).toEqual({ main: 'rgb(0, 0, 0)', container: 'rgba(38, 38, 38, 1)', onContainer: 'rgb(255, 255, 255)' })
    expect(eventColor('#00006b').lightColors.container).toBe('rgba(0, 0, 107, 0.16)')
    expect(eventColor('#8b84a0').lightColors.container).toBe('rgba(139, 132, 160, 0.16)')
  })

  it('a dark dot gets a light edge on the dark menu', () => {
    expect(dotColors('rgb(201, 63, 131)')).toEqual({ fill: 'rgb(201, 63, 131)', edge: 'rgb(201, 63, 131)' })
    expect(dotColors('rgb(0, 0, 0)')).toEqual({ fill: 'rgb(0, 0, 0)', edge: 'rgb(212, 212, 216)' })
  })
})
