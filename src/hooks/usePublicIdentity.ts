import { useState } from 'react';
import type { Person } from '../data/communityRoles';
import { asset, outfits, type Outfit } from '../data/town';

import { accounts } from '../data/demoAccounts';

export type ResidentAvatar = {avatar:Outfit; customAvatar?:string};
export type PublicIdentity = ResidentAvatar & {realName:string; nickname:string; name:string};
export const avatarChoices = [...outfits.filter(item=>item.id!=='custom'),{id:'campus' as const,name:'校园小龙'}];
export const avatarSource = (value:ResidentAvatar) => value.customAvatar ?? asset('characters/'+value.avatar+'.png');

const avatarKey = 'town-resident-avatar-v1-';
function readAvatar(person:Person):ResidentAvatar | undefined {
  if (person==='guest') return;
  try {
    const raw = localStorage.getItem(avatarKey+person) ?? (person==='student' ? localStorage.getItem('town-public-identity-v1') : null);
    const saved = JSON.parse(raw ?? 'null');
    const avatar = avatarChoices.find(item=>item.id===saved?.avatar)?.id ?? accounts[person].avatar;
    const image = saved?.customAvatar ?? saved?.image;
    if (typeof image==='string' && image.length<450000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) {
      return {avatar,customAvatar:image};
    }
    return {avatar};
  } catch { return; }
}

export function publicByline(realName:string, nickname:string) {
  const alias = nickname.trim();
  return alias && alias !== realName ? realName + '（' + alias + '）' : realName;
}

// Shared posts and wishes accept at most 20 characters, including the real name.
export function nicknameLimit(realName:string) { return 20 - realName.length - 2; }

const key = 'town-public-nicknames-v2';
function loadNicknames():Partial<Record<Person,string>> {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const data = JSON.parse(raw);
      return Object.fromEntries(Object.keys(accounts).filter(id=>typeof data?.[id]==='string').map(id=>[id,data[id]]));
    }
    // Older clients stored the alias and portrait together.
    const old = JSON.parse(localStorage.getItem('town-public-identity-v1') ?? 'null');
    if (typeof old?.name==='string' && old.name!=='我') return {student:old.name};
  } catch { /* No saved alias. */ }
  return {};
}

export function usePublicIdentity(person:Person) {
  const [nicknames,setNicknames] = useState(loadNicknames);
  const [portraits,setPortraits] = useState(()=>({
    student:readAvatar('student'),teacher:readAvatar('teacher'),manager:readAvatar('manager'),guest:undefined,
  }));
  const {realName,avatar} = import.meta.env.DEV ? accounts[person] : {realName:'小镇同学',avatar:'player' as const};
  const clean = (value:string) => value.trim().slice(0,nicknameLimit(realName)).trim();
  const nickname = person==='guest' ? '' : clean(nicknames[person] ?? '');
  const identity:PublicIdentity = {realName,nickname,name:publicByline(realName,nickname),...(portraits[person] ?? {avatar})};
  function saveAvatar({avatar,customAvatar}:ResidentAvatar) {
    if (person==='guest' || !avatarChoices.some(item=>item.id===avatar)) return false;
    const next = {avatar,customAvatar};
    try { localStorage.setItem(avatarKey+person,JSON.stringify(next)); }
    catch { return false; }
    setPortraits(current=>({...current,[person]:next}));
    return true;
  }
  function save(value:string) {
    if (person==='guest') return false;
    const next = {...nicknames,[person]:clean(value)};
    try { localStorage.setItem(key,JSON.stringify(next)); }
    catch { return false; }
    setNicknames(next);
    return true;
  }
  return {identity,save,saveAvatar};
}
