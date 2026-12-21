export type AnonymousIdentity = { name:string; symbol:string; color:string };
export const anonymousKey = 'town-anonymous-identity-v1';
const symbols = ['☾','✦','☁','❋','◇','☀'];
const colors = ['#617e91','#7f739e','#71927e','#b48b62','#a97483','#65768c'];

// Normalize public snapshots without ever accepting a photo or allocating a new color.
export function normalizeIdentity(value:unknown):AnonymousIdentity {
  const data = (value && typeof value==='object' ? value : {}) as Partial<AnonymousIdentity>;
  return {
    name:typeof data.name==='string' && data.name.trim() ? data.name.trim().slice(0,20) : '匿名小龙',
    symbol:symbols.find(symbol=>symbol===data.symbol) ?? '◇',
    color:colors.find(color=>color===data.color) ?? colors[5],
  };
}

let sessionColor:string|undefined;
export function readAnonymousIdentity():AnonymousIdentity {
  let saved:Partial<AnonymousIdentity> & {renamedAt?:number;avatar?:unknown;image?:unknown} = {};
  try {
    const data = JSON.parse(localStorage.getItem(anonymousKey) ?? 'null');
    if (data && typeof data==='object') saved = data;
    else saved.name = localStorage.getItem('town-anonymous-name') ?? undefined;
  } catch { /* The in-memory color also works without browser storage. */ }
  const color = colors.find(item=>item===saved.color) ?? sessionColor ?? colors[Math.floor(Math.random()*colors.length)];
  sessionColor = color;
  const identity = normalizeIdentity({name:saved.name,color,symbol:'✦'});
  if (saved.color!==color || saved.symbol!==identity.symbol || saved.avatar || saved.image) {
    try { localStorage.setItem(anonymousKey,JSON.stringify({...identity,renamedAt:saved.renamedAt})); }
    catch { /* Keep the same color for the rest of this session. */ }
  }
  return identity;
}
