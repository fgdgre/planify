type ScrollState = {
  tops: number[]
  scrollTop: number
  clientHeight: number
  scrollHeight: number
}

const TOP_OFFSET = 80

export const currentSectionIndex = ({ tops, scrollTop, clientHeight, scrollHeight }: ScrollState): number => {
  const maxScroll = Math.max(0, scrollHeight - clientHeight)
  const endZone = Math.min(clientHeight, maxScroll)
  const endProgress = endZone ? Math.min(1, Math.max(0, 1 - (maxScroll - scrollTop) / endZone)) : 0
  const line = scrollTop + TOP_OFFSET + endProgress * (clientHeight - TOP_OFFSET)

  return Math.max(0, tops.findLastIndex((top) => top <= line))
}
