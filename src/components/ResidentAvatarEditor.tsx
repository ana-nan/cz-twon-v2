import { useRef, useState } from 'react';
import { acceptedImages, prepareImage } from '../data/prepareImage';
import { avatarChoices, avatarSource, type PublicIdentity, type ResidentAvatar } from '../hooks/usePublicIdentity';
import { Icon } from './Icon';

export function ResidentAvatarEditor({profile,onSave,onClose}:{
  profile:PublicIdentity;
  onSave:(value:ResidentAvatar)=>boolean;
  onClose:()=>void;
}) {
  const [draft,setDraft] = useState<ResidentAvatar>({avatar:profile.avatar,customAvatar:profile.customAvatar});
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  async function upload(file?:File) {
    if (!file || busy) return;
    setError('');
    setBusy(true);
    try {
      const customAvatar = await prepareImage(file,32*1024);
      setDraft({avatar:profile.avatar,customAvatar});
    } catch (e) {
      setError(e instanceof Error ? e.message : '图片读取失败，请换一张。');
    } finally {setBusy(false);}
  }

  function save() {
    if (onSave(draft)) onClose();
    else setError('头像保存失败，请检查浏览器存储空间。');
  }

  return <section className="identity-editor resident-avatar-editor" aria-label="更换居民头像">
    <header><strong>居民头像</strong>
      <button type="button" onClick={onClose} aria-label="关闭头像设置"><Icon name="close" size={18}/></button>
    </header>
    <div className="identity-custom">
      <span className="identity-avatar public-avatar"><img src={avatarSource(draft)} alt="居民头像预览"/></span>
      <div><strong>{profile.name}</strong><small>公开发言时显示</small></div>
    </div>
    <div className="resident-presets" role="group" aria-label="预设头像">
      {avatarChoices.map(({id,name})=><button key={id} type="button" title={name} aria-label={name}
        aria-pressed={!draft.customAvatar && draft.avatar===id} disabled={busy}
        onClick={()=>{setDraft({avatar:id});setError('');}}>
        <img src={avatarSource({avatar:id})} alt=""/>
      </button>)}
    </div>
    <input hidden type="file" aria-label="选择头像文件" ref={input} accept={acceptedImages.join(',')}
      onChange={event=>{void upload(event.target.files?.[0]);event.target.value='';}}/>
    <button type="button" className="resident-upload" disabled={busy} onClick={()=>input.current?.click()}>
      <Icon name="poster" size={16}/>{busy?'正在处理…':'上传头像'}
    </button>
    <p className="rename-rule">支持 JPG、PNG 和 WebP，最大 5 MB。</p>
    {error && <p role="alert" className="identity-error">{error}</p>}
    <footer>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="identity-save" disabled={busy} onClick={save}>保存</button>
    </footer>
  </section>;
}
