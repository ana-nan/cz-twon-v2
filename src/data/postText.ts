import { stickers, type StickerId } from './discussions';
export const POST_LIMIT = 1500;
export const textColors = [
  { label: '砖红', value: '#a83d3d', display: '#ffa69f' }, { label: '琥珀', value: '#8c591a', display: '#f3c178' },
  { label: '松绿', value: '#27674f', display: '#98dbb7' }, { label: '湖蓝', value: '#295e93', display: '#9dcfff' },
  { label: '藤紫', value: '#754897', display: '#d4b4f4' },
];
export function displayTextColor(value?: string) {
  const ink = textColors.find(color => color.value === value);
  return ink ? `var(--message-ink-${ink.value.slice(1)}, ${ink.display})` : undefined;
}
export const textSizes = [14, 16, 20, 24, 30];
export type MessageDraft = {body: string; textRuns?: TextRun[]};
export const emptyMessage: MessageDraft = {body:''};
export function stickerText(id: StickerId) { return '[' + stickers[id].label + ']'; }
export type TextRun = { text: string; sticker?: StickerId; bold?: boolean; italic?: boolean; color?: string; size?: number };

export function readTextRuns(value: unknown, body: string): TextRun[] | undefined {
  if (!Array.isArray(value) || !value.length || value.length > POST_LIMIT) return;
  const runs: TextRun[] = [];
  for (const part of value) {
    if (!part || typeof part.text !== 'string' || !part.text) return;
    const run: TextRun = { text: part.text };
    if (typeof part.sticker === 'string' && Object.hasOwn(stickers, part.sticker) && part.text === stickerText(part.sticker as StickerId)) run.sticker = part.sticker as StickerId;
    if (part.bold === true) run.bold = true;
    if (part.italic === true) run.italic = true;
    if (textColors.some(color => color.value === part.color)) run.color = part.color;
    if (textSizes.includes(part.size)) run.size = part.size;
    runs.push(run);
  }
  if (runs.map(run => run.text).join('') === body && runs.some(run => run.bold || run.italic || run.size || run.color || run.sticker)) return runs;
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
