import { useId } from 'react';
import { characterArt } from '../data/characterArt';
import type { Outfit } from '../data/town';

type HeadCrop = {
  width: number;
  height: number;
  box: [number, number, number, number];
  outline: string;
};

// These silhouettes crop the existing PNGs at the head/hat edge. In particular,
// the flame beside the shoulder never becomes part of the wardrobe portrait.
const heads: Record<Exclude<Outfit, 'custom'>, HeadCrop> = {
  player: {
    width: 468, height: 649, box: [35, 0, 433, 400],
    outline: 'M0 0H468V317C450 353 411 371 359 380C330 386 305 389 282 383L246 379L211 380C183 391 162 390 143 390C120 399 94 383 85 363C62 358 49 341 55 317C42 307 42 285 49 270L0 240Z',
  },
  mushroom: {
    width: 502, height: 649, box: [35, 0, 467, 410],
    outline: 'M0 0H502V318C483 344 453 357 431 368C398 388 353 396 313 391L280 392L222 394C204 409 183 410 164 399C136 402 109 393 99 379C85 367 80 354 76 339L39 300L0 250Z',
  },
  explorer: {
    width: 498, height: 651, box: [35, 0, 463, 410],
    outline: 'M0 0H498V338C495 362 468 377 440 370L415 383C371 402 304 407 267 393L217 391C195 408 155 409 133 391L115 375C79 382 66 359 73 336L49 309L44 276L0 240Z',
  },
  campus: {
    width: 476, height: 649, box: [35, 0, 441, 403],
    outline: 'M0 0H476V315C456 352 418 375 360 385C328 391 304 392 279 384L243 381L210 383C181 399 155 397 140 389C115 397 92 379 85 362C61 357 49 340 55 316C43 305 43 283 49 270L0 239Z',
  },
  kitty: {
    width: 1065, height: 1477, box: [110, 0, 945, 930],
    outline: 'M0 0H1065V650C1045 805 970 878 846 917C817 930 785 918 760 910C723 904 701 889 670 885L520 884C465 899 430 896 401 897C374 916 334 901 312 893C258 909 219 887 210 855C156 836 147 790 164 759C138 720 137 683 154 651L0 600Z',
  },
  simpson: {
    width: 1065, height: 1477, box: [100, 0, 945, 922],
    outline: 'M0 0H1065V749C1014 834 935 869 846 886C791 906 721 907 680 886C619 879 576 884 540 879L425 879C383 893 352 883 337 868C303 897 260 905 231 879C186 876 166 846 171 817C137 797 120 771 124 741L102 682L0 600Z',
  },
  batman: {
    width: 1065, height: 1477, box: [100, 0, 955, 928],
    outline: 'M0 0H1065V700C1044 788 977 848 889 872C836 892 777 903 724 889L675 878L564 878C526 891 482 891 451 877C421 894 378 897 347 879C312 899 269 899 242 878C203 878 171 847 173 817C138 800 120 773 126 739L104 682L0 600Z',
  },
  jojo: {
    width: 1065, height: 1477, box: [280, 0, 580, 516],
    outline: 'M275 0H840V289L855 319L833 348L806 359L783 384L768 437L738 461L713 496L682 506L652 483L623 455L588 456L570 441L546 427L505 424L475 399L451 385L428 386L404 364C363 372 331 350 330 327C308 316 307 286 322 269C313 245 324 214 346 208L338 178Z',
  },
};

export function OutfitPortrait({ outfit, className }: { outfit: Outfit; className?: string }) {
  const clipId = `outfit-head-${useId().replace(/:/g, '')}`;
  const source = characterArt(outfit);
  // A drawing has no predictable head position: preserve the complete artwork.
  if (outfit === 'custom') return <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <image href={source} width="100" height="100" preserveAspectRatio="xMidYMid meet" transform="translate(100 0) scale(-1 1)"/>
  </svg>;

  const { width, height, box, outline } = heads[outfit];
  return <svg className={className} viewBox={box.join(' ')} preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
    <defs><clipPath id={clipId} clipPathUnits="userSpaceOnUse"><path d={outline}/></clipPath></defs>
    <g transform={`translate(${2 * box[0] + box[2]} 0) scale(-1 1)`}>
      <image href={source} width={width} height={height} clipPath={`url(#${clipId})`}/>
    </g>
  </svg>;
}
