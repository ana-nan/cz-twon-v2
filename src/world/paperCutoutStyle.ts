/** A thin, translucent paper rim and a low shadow follow the original alpha.
 * Distances are scene CSS pixels so the finish scales with the same camera. */
const depths = {
  distant: { rim: .45, paperOpacity: .34, thickness: .2, lift: .55, blur: .45, opacity: .08 },
  middle: { rim: 1.2, paperOpacity: .62, thickness: .55, lift: 1.7, blur: 1.1, opacity: .16 },
  foreground: { rim: 1.6, paperOpacity: .66, thickness: .8, lift: 2.4, blur: 1.5, opacity: .19 },
  character: { rim: .8, paperOpacity: .55, thickness: .4, lift: 1.2, blur: .8, opacity: .14 },
} as const;

type PaperDepth = keyof typeof depths;
export function paperFilterId(entityId: string, night: boolean) {
  let depth: PaperDepth = 'middle';
  if (/^far-campus-|^original-sky-|^original-mountain-|^original-cloud-|^original-moon|^original-distant-/.test(entityId) || entityId === 'original-sailboat') depth = 'distant';
  else if (/foreground|front-post|front-rail|canopy|bench-lower|stool-front-flowerbed/.test(entityId)) depth = 'foreground';
  else if (entityId === 'character') depth = 'character';
  return `town-paper-${depth}-${night ? 'night' : 'day'}`;
}

export function paperFilterMarkup() {
  return `<defs>${[false, true].flatMap(night => Object.entries(depths).map(([depth, values]) => {
    const shadow = night ? '#071429' : '#2d3b36';
    const paper = night ? '#e6ddc8' : '#fff5df';
    const paperOpacity = values.paperOpacity * (night ? .76 : 1);
    return `<filter id="town-paper-${depth}-${night ? 'night' : 'day'}" x="-20%" y="-50%" width="140%" height="200%" color-interpolation-filters="sRGB">
      <feMorphology in="SourceAlpha" operator="dilate" radius="${values.rim}" result="rimAlpha"/>
      <feGaussianBlur in="rimAlpha" stdDeviation="${values.blur}" result="softShadow"/>
      <feOffset in="softShadow" dx=".5" dy="${values.lift}" result="castShadow"/>
      <feFlood flood-color="${shadow}" flood-opacity="${values.opacity}" result="shadowColor"/>
      <feComposite in="shadowColor" in2="castShadow" operator="in" result="shadow"/>
      <feOffset in="rimAlpha" dx=".25" dy="${values.thickness}" result="edgeAlpha"/>
      <feFlood flood-color="${night ? '#8c816c' : '#b09b77'}" flood-opacity=".32" result="edgeColor"/>
      <feComposite in="edgeColor" in2="edgeAlpha" operator="in" result="edge"/>
      <feFlood flood-color="${paper}" flood-opacity="${paperOpacity}" result="paperColor"/>
      <feComposite in="paperColor" in2="rimAlpha" operator="in" result="paper"/>
      <feMerge><feMergeNode in="shadow"/><feMergeNode in="edge"/><feMergeNode in="paper"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`;
  })).join('')}</defs>`;
}
