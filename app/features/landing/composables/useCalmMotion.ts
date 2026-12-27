export function useCalmMotion() {
  const isMounted = useMounted()
  const reducedMotion = usePreferredReducedMotion()

  return computed(() => isMounted.value && reducedMotion.value === 'reduce')
}
