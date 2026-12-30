type Channels = [number, number, number]

const BACKGROUND_STRENGTH = 0.16
const TEXT_STRENGTH = 0.55
const DARKEST_TEXT = 110
const CLOSEST = 60
const DARK_DOT = 70
const BLACK = 40

export const EVENT_PALETTE = [
  { name: 'Blue', hex: '#2f78e0' },
  { name: 'Green', hex: '#1f9a54' },
  { name: 'Orange', hex: '#dc6b1f' },
  { name: 'Purple', hex: '#7a5fd0' },
  { name: 'Pink', hex: '#c93f83' },
  { name: 'Teal', hex: '#0f8a94' },
  { name: 'Gold', hex: '#a87900' },
  { name: 'Gray', hex: '#8b84a0' },
]

const channelsOf = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number) as Channels

const brightnessOf = ([r, g, b]: Channels) => 0.299 * r + 0.587 * g + 0.114 * b

const isNearBlack = (main: Channels) => brightnessOf(main) < BLACK && Math.max(...main) - Math.min(...main) < BLACK

const shadesOf = (main: Channels) => {
  if (isNearBlack(main)) {
    const lifted = main.map((channel) => Math.round(channel * 0.85 + 255 * 0.15))
    return { main: `rgb(${main.join(', ')})`, container: `rgba(${lifted.join(', ')}, 1)`, onContainer: 'rgb(255, 255, 255)' }
  }

  const strength = Math.min(TEXT_STRENGTH, (DARKEST_TEXT * TEXT_STRENGTH) / Math.max(1, brightnessOf(main)))
  const text = main.map((channel) => Math.round(channel * strength))

  return {
    main: `rgb(${main.join(', ')})`,
    container: `rgba(${main.join(', ')}, ${BACKGROUND_STRENGTH})`,
    onContainer: `rgb(${text.join(', ')})`,
  }
}

export const eventColor = (hex: string) => ({
  colorName: '',
  lightColors: shadesOf([1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Channels),
})

export const readableColor = ({ colorName, lightColors }: ReturnType<typeof eventColor>) => ({ colorName, lightColors: shadesOf(channelsOf(lightColors.main)) })

export const calendarColor = (key: string, color: ReturnType<typeof eventColor>) => ({ ...readableColor(color), colorName: key })

export const dotColors = (main: string) => ({ fill: main, edge: brightnessOf(channelsOf(main)) < DARK_DOT ? 'rgb(212, 212, 216)' : main })

export const lookAlike = (one: string, two: string) => {
  const [a, b] = [channelsOf(one), channelsOf(two)]
  return Math.hypot(...a.map((channel, index) => channel - b[index]!)) < CLOSEST
}

export const PRESET_COLORS = EVENT_PALETTE.slice(0, -1).map(({ hex }) => eventColor(hex))

export const INTERNAL_CALENDAR_COLOR = eventColor(EVENT_PALETTE.at(-1)!.hex)
