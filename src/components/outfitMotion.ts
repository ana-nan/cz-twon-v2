export function animateOutfitChange(image: HTMLImageElement | null) {
  if (!image || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const animation of image.getAnimations()) {
    if (animation.id === 'outfit-change') animation.cancel();
  }
  image.animate([
    { translate: '0 1px', scale: '1.03 .97' },
    { translate: '0 -5px', scale: '.985 1.025', offset: .4 },
    { translate: '0 0', scale: '1.015 .99', offset: .73 },
    { translate: '0 0', scale: '1' },
  ], { id: 'outfit-change', duration: 340, easing: 'ease-out' });
}
