import type { Person } from './communityRoles';

// Only the static demo build opts into simulated identities outside the dev server.
export const staticDemo = !import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true';
export const demoMode = import.meta.env.DEV || staticDemo;

// Campus accounts supply the name and default avatar. Plaza outfits are independent.
export const accounts = {
  student: { realName: '林小满', avatar: 'player' },
  teacher: { realName: '许知遥', avatar: 'mushroom' },
  manager: { realName: '陈予安', avatar: 'campus' },
  guest: { realName: '方野', avatar: 'explorer' },
} as const;

// Unscoped content from older builds belongs to the default demo account.
export function localAccountId(person:Person) {
  return person==='student' ? 'local' : 'local:'+person;
}
