export const POST_LIMIT = 1500;
export const textColors = [
  { label: '砖红', value: '#a83d3d' }, { label: '琥珀', value: '#8c591a' },
  { label: '松绿', value: '#27674f' }, { label: '湖蓝', value: '#295e93' },
  { label: '藤紫', value: '#754897' },
];
export const textSizes = [14, 16, 20, 24, 30];
export type TextRun = { text: string; bold?: boolean; italic?: boolean; color?: string; size?: number };

export function readTextRuns(value: unknown, body: string): TextRun[] | undefined {
  if (!Array.isArray(value) || !value.length || value.length > POST_LIMIT) return;
  const runs: TextRun[] = [];
  for (const part of value) {
    if (!part || typeof part.text !== 'string' || !part.text) return;
    const run: TextRun = { text: part.text };
    if (part.bold === true) run.bold = true;
    if (part.italic === true) run.italic = true;
    if (textColors.some(color => color.value === part.color)) run.color = part.color;
    if (textSizes.includes(part.size)) run.size = part.size;
    runs.push(run);
  }
  if (runs.map(run => run.text).join('') === body && runs.some(run => run.bold || run.italic || run.size || run.color)) return runs;
}

export function trimmedRuns(runs: TextRun[] | undefined, body: string) {
  if (!runs) return;
  const start = body.length - body.trimStart().length;
  const end = body.trimEnd().length;
  let offset = 0;
  const result: TextRun[] = [];
  for (const run of runs) {
    const text = run.text.slice(Math.max(0, start - offset), Math.max(0, end - offset));
    if (text) result.push({ ...run, text });
    offset += run.text.length;
  }
  return readTextRuns(result, body.trim());
}
