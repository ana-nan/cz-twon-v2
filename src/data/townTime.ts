// Both scheduling forms accept Beijing wall time, independent of the browser's timezone.
export const beijingTime = (value: string) => Date.parse(value + '+08:00');
export const beijingInputValue = (timestamp: number) =>
  new Date(timestamp + 8 * 3600000).toISOString().slice(0, 16);
