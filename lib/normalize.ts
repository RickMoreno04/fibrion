export function normalize(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/^(aws|amazon)\s+/, '')
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
}
