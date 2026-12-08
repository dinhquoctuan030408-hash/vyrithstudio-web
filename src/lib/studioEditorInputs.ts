function uniqueEditorItems(items: string[]): string[] {
  const seen = new Set<string>();
  return items
    .map((item) => item.trim())
    .filter((item) => {
      if (!item) return false;
      const normalized = item.toLocaleLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

export function parseEditorList(value: string): string[] {
  return uniqueEditorItems(value.split(/[,\n]/));
}

export function parseEditorLines(value: string): string[] {
  return uniqueEditorItems(value.split('\n'));
}
