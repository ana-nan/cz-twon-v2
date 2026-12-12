import { useEffect } from 'react';

// The opening artwork lives outside React so it can paint while the app downloads.
export function TownIntro() {
  useEffect(() => {
    const intro = document.getElementById('town-intro');
    if (!intro) return;
    const events = new AbortController();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finish = () => {
      events.abort();
      intro.remove();
    };
    for (const event of ['pointerdown', 'keydown']) {
      window.addEventListener(event, finish, {capture: true, signal: events.signal});
    }

    // Wait for the visible illustration and player, not every alternate outfit or scene layer.
    const artwork = document.querySelectorAll<HTMLImageElement>(
      '#town-intro img, .is-day .world-still:not(.world-still-night), .is-night .world-still-night, .is-player .character-art'
    );
    const ready = Promise.allSettled([...artwork].map(image => image.decode()));
    const minimum = reduced ? 0 : Math.max(0, 740 - performance.now());
    const hold = window.setTimeout(() => {
      void ready.then(() => {
        if (events.signal.aborted) return;
        const logo = intro.querySelector<HTMLElement>('.intro-logo');
        const target = document.querySelector('.brand-logo')?.getBoundingClientRect();
        if (reduced || !logo || !target?.width) return finish();
        const start = logo.getBoundingClientRect();
        intro.classList.add('is-arriving');
        const move = logo.animate([
          {transform: 'none'},
          {transform: `translate(${target.x-start.x}px,${target.y-start.y}px) scale(${target.width/start.width})`},
        ], {duration: 500, easing: 'cubic-bezier(.58,0,.19,1)', fill: 'forwards'});
        move.onfinish = finish;
      });
    }, minimum);
    const deadline = window.setTimeout(finish, 2600);
    return () => {
      events.abort();
      clearTimeout(hold);
      clearTimeout(deadline);
    };
  }, []);
  return null;
}
