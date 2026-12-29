export const dayLabel = (date: Date) =>
  date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }).replace(',', '')

export const daysLabel = (start: Date, end: Date) =>
  start.toDateString() === end.toDateString() ? dayLabel(start) : `${dayLabel(start)} – ${dayLabel(end)}`
