// Picks the names a typo most likely meant, closest first; far-off names are dropped.
export function closestNames(typed: string, names: string[], limit: number): string[] {
  const target = typed.toLowerCase();
  // About one wrong letter in four is still a typo; at least two so short names get a chance.
  const maxDistance = Math.max(2, Math.floor(target.length / 4));
  return names
    .map((name) => ({ name, distance: editDistance(target, name.toLowerCase()) }))
    .filter(({ distance }) => distance <= maxDistance)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
    .map(({ name }) => name);
}

// Levenshtein distance: the fewest single-letter inserts, deletes or swaps to turn a into b.
function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}
