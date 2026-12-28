export function nullIfEmpty(value: string | null): string | null {
  return value !== null && value.length > 0 ? value : null;
}
