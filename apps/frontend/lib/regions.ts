const normalize = (value: string) => value.toLowerCase().replace(/&/g, " and ").trim().replace(/\s+/g, " ");

export function matchesRegion(name: string, query: string) {
  return normalize(name).includes(normalize(query));
}

// An outline and a catalog entry can exist independently.
type Region = { name: string };
export function regionNames(outlines: readonly Region[], catalog: readonly Region[]) {
  return [...new Set([...outlines, ...catalog].map(item => item.name))].sort();
}
