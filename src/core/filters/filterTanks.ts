export function filterTanks<T>(
  tanks: readonly T[],
  predicate: (tank: T) => boolean,
): readonly T[] {
  return tanks.filter(predicate)
}
