import { white } from '@carbon/themes';
import { textColors } from './postText';

// Slate navigation and ivory reading surfaces share one community palette.
// A dialog owns these properties so shared editors also inherit the right theme.
export const circleTheme = {
  ...Object.fromEntries(textColors.map(({ value }) => [
    '--message-ink-' + value.slice(1), value,
  ])),
  '--ui-paper': '#fffefa',
  '--ui-surface': '#f0f2f3',
  '--ui-tint': '#f0f2f3',
  '--ui-selected': '#e5e9ef',
  '--ui-line': '#e0e2e1',
  '--ui-rim': '#84919e',
  '--ui-ink': '#2d333e',
  '--ui-muted': '#5d6673',
  '--ui-action': '#44536e',
  '--ui-action-hover': '#273247',
  '--ui-gold': '#2d333e',
  '--ui-input': '#f7f7f5',
  '--ui-chrome': '#fcfbf6',
  '--ui-rail': '#273247',
  '--ui-on-rail': '#dbe1e7',
  '--ui-rail-selected': '#f3f2eb',
  '--ui-heart': '#44536e',
  '--ui-heart-bg': '#e5e9ef',
  '--ui-heart-line': '#aab5c3',
  '--town-on-action': white.textOnColor,
  '--ui-button': '#37465f',
  '--ui-title-font': '"IBM Plex Sans", "PingFang SC", "Microsoft YaHei", sans-serif',
  '--ui-body-font': '"IBM Plex Sans", "PingFang SC", "Microsoft YaHei", sans-serif',
  '--ui-radius': '8px',
  '--ui-lift': 'none',
};
