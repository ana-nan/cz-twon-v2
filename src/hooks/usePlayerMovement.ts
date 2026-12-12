import { useCallback, useEffect, useRef, useState } from 'react';
import type { Point } from '../data/town';

import { classicNavigation } from './walkableWorld';
export const constrainToPlaza = classicNavigation.nearestWalkable;

export function usePlayerMovement(disabled: boolean, interact: () => void, wave: () => void, navigation = classicNavigation) {
  const { walkingRoute, isWalkable } = navigation;
  const [motion, setMotion] = useState({ position: { x: 800, y: 716 }, moving: false, left: false });
  const [target, setTarget] = useState<Point | null>(null);
  const current = useRef(motion.position);
  const route = useRef<Point[]>([]);
  const keys = useRef(new Set<string>());
  const callbacks = useRef({ disabled, interact, wave });
  callbacks.current = { disabled, interact, wave };

  useEffect(() => {
    const position = navigation.nearestWalkable(current.current);
    if (position !== current.current) {
      current.current = position;
      setMotion(previous => ({ ...previous, position, moving:false }));
    }
    if (route.current.length) {
      route.current = navigation.walkingRoute(position, route.current[route.current.length - 1]);
      setTarget(route.current.at(-1) ?? null);
    }
  }, [navigation]);

  const walkTo = useCallback((point: Point) => {
    route.current = walkingRoute(current.current,point);
    setTarget(route.current[route.current.length - 1] ?? null);
  }, [walkingRoute]);

  useEffect(() => {
    const directions: Record<string, Point> = {
      w: { x: 0, y: -1 }, arrowup: { x: 0, y: -1 }, s: { x: 0, y: 1 }, arrowdown: { x: 0, y: 1 },
      a: { x: -1, y: 0 }, arrowleft: { x: -1, y: 0 }, d: { x: 1, y: 0 }, arrowright: { x: 1, y: 0 },
    };
    const down = (event: KeyboardEvent) => {
      if (callbacks.current.disabled || (event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return;
      const key = event.key.toLowerCase();
      if (directions[key]) { event.preventDefault(); keys.current.add(key); route.current = []; setTarget(null); }
      if (key === 'e' && !event.repeat) callbacks.current.interact();
      if (key === ' ' && !event.repeat && (event.target as HTMLElement).tagName !== 'BUTTON') { event.preventDefault(); callbacks.current.wave(); }
    };
    const up = (event: KeyboardEvent) => keys.current.delete(event.key.toLowerCase());
    const reset = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    let frame = 0;
    let previous = 0;
    let wasMoving = false;
    let facingLeft = false;
    let speed = 0;
    const tick = (now: number) => {
      const elapsed = previous ? Math.min((now - previous) / 1000, .05) : 0;
      previous = now;
      const start = current.current;
      let dx = 0, dy = 0;
      if (callbacks.current.disabled) keys.current.clear();
      else keys.current.forEach(key => { dx += directions[key].x; dy += directions[key].y; });
      const keyboardDistance = Math.hypot(dx, dy);
      const followingRoute = !callbacks.current.disabled && route.current.length > 0;
      speed = keyboardDistance || followingRoute ? Math.min(195, speed + 2400 * elapsed) : 0;
      let remaining = speed * elapsed;
      if (keyboardDistance) {
        const next = { x: start.x + dx / keyboardDistance * remaining, y: start.y + dy / keyboardDistance * remaining };
        const horizontal = { x: next.x, y: start.y };
        const vertical = { x: start.x, y: next.y };
        current.current = isWalkable(next) ? next : isWalkable(horizontal) ? horizontal : isWalkable(vertical) ? vertical : start;
      } else if (followingRoute) {
        // Spend the rest of this frame's travel on the next segment at a corner.
        while (remaining > 0 && route.current.length) {
          const from = current.current, to = route.current[0];
          const length = Math.hypot(to.x - from.x, to.y - from.y);
          const step = Math.min(length, remaining);
          const next = step === length ? to : {
            x: from.x + (to.x - from.x) * step / length,
            y: from.y + (to.y - from.y) * step / length,
          };
          if (!isWalkable(next)) { route.current = []; break; }
          current.current = next;
          remaining -= step;
          if (step === length) route.current.shift();
        }
        if (!route.current.length) setTarget(null);
      }
      const movedX = current.current.x - start.x;
      const moving = Math.hypot(movedX, current.current.y - start.y) > .001;
      if (Math.abs(movedX) > .01) facingLeft = movedX < 0;
      if (moving || wasMoving !== moving) setMotion({ position: current.current, moving, left: facingLeft });
      wasMoving = moving;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
    };
  }, [isWalkable]);

  return { ...motion, target, walkTo };
}
