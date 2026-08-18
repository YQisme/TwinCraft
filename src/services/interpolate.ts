export function interpolate(
  template: string,
  vars: Record<string, number | string | boolean>,
): string {
  return template.replace(/\{\{\s*(?:Global\.)?([\w.]+)\s*\}\}/g, (_, name: string) => {
    const value = vars[name]
    if (value == null) return '--'
    if (typeof value === 'number') {
      return Number.isInteger(value) ? String(value) : value.toFixed(1)
    }
    return String(value)
  })
}
