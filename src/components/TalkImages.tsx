import { useRef, useState } from 'react';
import { talkImageLimits } from '../data/talkLimits.mjs';
import { acceptedImages, prepareImage } from '../data/prepareImage';
import { Icon } from './Icon';

type Field = keyof typeof talkImageLimits;
export type TalkImages = Partial<Record<Field,string>>;
const fields = {cover:'海报封面', guestAvatar:'嘉宾头像'};

export function TalkImageFields({images,disabled,onChange,onPending}:{
  images:TalkImages; disabled:boolean; onChange:(value:TalkImages)=>void; onPending:(pending:boolean)=>void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [field,setField] = useState<Field>('cover');
  const [error,setError] = useState('');
  async function select(file?:File) {
    if (!file || disabled) return;
    setError('');
    onPending(true);
    try { onChange({...images,[field]:await prepareImage(file,talkImageLimits[field],field==='cover'?1.5:1,field==='cover'?960:200)}); }
    catch(e) { setError(e instanceof Error?e.message:'无法处理图片。'); }
    finally { onPending(false); }
  }
  function pick(key:Field) {
    setField(key);
    input.current?.click();
  }
  function remove(key:Field) {
    setError('');
    onChange({...images,[key]:undefined});
  }
  return <div className="talk-image-fields">
    <input ref={input} type="file" hidden accept={acceptedImages.join(',')} aria-label={fields[field]}
      onChange={e=>{void select(e.target.files?.[0]);e.target.value='';}}/>
    <div className="expert-pair">
      {(Object.keys(fields) as Field[]).map(key=>{
        const src = images[key];
        const title = fields[key];
        return <div className="talk-image-field" key={key}>
          <button type="button" className="talk-image-pick" onClick={()=>pick(key)} disabled={disabled}
            aria-label={(src?'更换':'上传')+title}>
            <span className={'talk-image-preview '+key}>
              {src ? <img src={src} alt={title+'预览'}/> : <Icon name={key==='cover'?'poster':'people'} size={22}/>}
            </span>
            <span><strong>{title}</strong><small>{src?'更换图片':key==='cover'?'上传横图 · 3:2':'上传头像 · 1:1'}</small></span>
            {!src && <Icon name="plus" size={18}/>}
          </button>
          {src && <button type="button" className="talk-image-remove" onClick={()=>remove(key)} disabled={disabled} aria-label={'移除'+title}>移除</button>}
        </div>;
      })}
    </div>
    <small>图片选填，支持 JPG、PNG、WebP，每张最大 5 MB。</small>
    {error && <p className="expert-error" role="alert">{error}</p>}
  </div>;
}
