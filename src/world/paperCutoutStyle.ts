/** Separate the thin paper rim on the moving sprites from the scenery's pencil lines. */
const depths = {
  distant:    { width: .87, highlight: .31, ink: .18, lift: .7, shadow: .08 },
  middle:     { width: 1.25, highlight: .75, ink: .51, lift: 1.6, shadow: .17 },
  foliage:    { width: 1.4, highlight: .74, ink: .55, lift: 1.9, shadow: .18 },
  foreground: { width: 1.6, highlight: .81, ink: .56, lift: 2.3, shadow: .21 },
} as const;

type PaperDepth = keyof typeof depths | 'character';
export function paperFilterId(entityId: string, night: boolean) {
  let depth: PaperDepth = 'middle';
  if (/^far-campus-|^original-(sky-|mountain-|cloud-|moon|distant-|sailboat)/.test(entityId)) depth = 'distant';
  else if (/foreground|front-post|front-rail|canopy|bench-lower|stool-front-flowerbed/.test(entityId)) depth = 'foreground';
  else if (/tree|garden|hedge|flowerbed|shrub/.test(entityId)) depth = 'foliage';
  else if (entityId === 'character') depth = 'character';
  return `town-paper-${depth}-${night ? 'night' : 'day'}`;
}

function pencilEdge(depth: keyof typeof depths, night: boolean) {
  const { width, highlight, ink, lift, shadow } = depths[depth];
  const leaf = depth === 'foliage';
  const dark = night ? '#161a3b' : leaf ? '#254936' : '#66422f';
  const light = depth === 'distant' ? '#cee8ff'
    : night ? (leaf ? '#e2da9e' : '#ffe3ac') : (leaf ? '#fff5ac' : '#fff5d6');
  // Soften pixel stairs on the cut line before tightening the alpha falloff.
  // Two opposing offsets taper the light and dark strokes with the slope of the edge.
  return `<filter id="town-paper-${depth}-${night ? 'night' : 'day'}" x="-15%" y="-30%" width="130%" height="160%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${width}" result="wash"/>
    <feOffset in="wash" dx=".6" dy="${lift}" result="cast"/>
    <feFlood flood-color="${dark}" flood-opacity="${shadow}"/>
    <feComposite in2="cast" operator="in" result="shadow"/>
    <feComponentTransfer in="wash" result="stroke">
      <feFuncA type="linear" slope="3.6" intercept="-.43"/>
    </feComponentTransfer>
    <feOffset in="stroke" dx="${width * .25}" dy="${width * .64}" result="shadeSide"/>
    <feFlood flood-color="${dark}" flood-opacity="${ink}"/>
    <feComposite in2="shadeSide" operator="in" result="ink"/>
    <feOffset in="stroke" dx="${-width * .32}" dy="${-width * .52}" result="lightSide"/>
    <feFlood flood-color="${light}" flood-opacity="${highlight * (night ? .84 : 1)}"/>
    <feComposite in2="lightSide" operator="in" result="light"/>
    <feMerge><feMergeNode in="shadow"/><feMergeNode in="ink"/><feMergeNode in="light"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
}

// The portrait in the wardrobe shares this filter with the residents.
function characterRim(night: boolean) {
  return `<filter id="town-paper-character-${night ? 'night' : 'day'}" x="-20%" y="-50%" width="140%" height="200%" color-interpolation-filters="sRGB">
    <feMorphology in="SourceAlpha" operator="dilate" radius=".8" result="rimAlpha"/>
    <feGaussianBlur in="rimAlpha" stdDeviation=".8" result="softShadow"/>
    <feOffset in="softShadow" dx=".5" dy="1.2" result="castShadow"/>
    <feFlood flood-color="${night ? '#071429' : '#2d3b36'}" flood-opacity=".14" result="shadowColor"/>
    <feComposite in="shadowColor" in2="castShadow" operator="in" result="shadow"/>
    <feOffset in="rimAlpha" dx=".25" dy=".4" result="edgeAlpha"/>
    <feFlood flood-color="${night ? '#8c816c' : '#b09b77'}" flood-opacity=".32" result="edgeColor"/>
    <feComposite in="edgeColor" in2="edgeAlpha" operator="in" result="edge"/>
    <feFlood flood-color="${night ? '#e6ddc8' : '#fff5df'}" flood-opacity="${night ? .418 : .55}" result="paperColor"/>
    <feComposite in="paperColor" in2="rimAlpha" operator="in" result="paper"/>
    <feMerge><feMergeNode in="shadow"/><feMergeNode in="edge"/><feMergeNode in="paper"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
}

export function paperFilterMarkup() {
  const layers = Object.keys(depths) as (keyof typeof depths)[];
  return `<defs>${[false, true].flatMap(night => [
    characterRim(night), ...layers.map(depth => pencilEdge(depth, night)),
  ]).join('')}</defs>`;
}
