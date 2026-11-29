import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Schema, type Mark, type Node as DocumentNode } from 'prosemirror-model';
import { EditorState, Plugin } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { baseKeymap, splitBlockKeepMarks, toggleMark } from 'prosemirror-commands';
import { keymap } from 'prosemirror-keymap';
import { history, redo, undo } from 'prosemirror-history';
import { Icon } from './Icon';
import { EditorPopover } from './EditorPopover';
import { MessageExpressions } from './MessageExpressions';
import { stickers, type StickerId } from '../data/discussions';
import { asset } from '../data/town';
import { displayTextColor, POST_LIMIT, stickerText, readTextRuns, textColors, textSizes, type TextRun } from '../data/postText';
import 'prosemirror-view/style/prosemirror.css';
import './post-text.css';

const schema = new Schema({
  nodes: {
    doc: { content: 'paragraph+' },
    paragraph: { content: 'inline*', group: 'block', parseDOM: [{tag:'p'}, {tag:'div'}], toDOM: () => ['p', 0] },
    sticker: {group:'inline',inline:true,atom:true,attrs:{id:{}},
      leafText:node=>stickerText(node.attrs.id),
      parseDOM:[{tag:'span[data-sticker]',getAttrs:el=>el.dataset.sticker && Object.hasOwn(stickers,el.dataset.sticker) ? {id:el.dataset.sticker} : false}],
      toDOM:node=>{
        const id=node.attrs.id as StickerId, sticker=stickers[id];
        return ['span',{'data-sticker':id,class:'inline-dragon',contenteditable:'false'},['img',{src:asset('characters/'+sticker.dragon+'.png'),alt:sticker.label,title:sticker.label}]];
      }},
    text: { group: 'inline' },
  },
  marks: {
    bold: { parseDOM: [{tag:'strong'}, {tag:'b'}, {style:'font-weight', getAttrs: v => /^(bold|[7-9]00)$/.test(v) ? null : false}], toDOM: () => ['strong', 0] },
    italic: { parseDOM: [{tag:'em'}, {tag:'i'}, {style:'font-style=italic'}], toDOM: () => ['em', 0] },
    color: { attrs: {value:{}}, parseDOM:[{tag:'span[data-ink]', getAttrs: el => textColors.some(c=>c.value===el.dataset.ink) ? {value:el.dataset.ink} : false}],
      toDOM: mark => ['span', {'data-ink':mark.attrs.value, style:'color:'+displayTextColor(mark.attrs.value)}, 0] },
    size: { attrs: {value:{}}, parseDOM:[{tag:'span[data-size]', getAttrs: el => textSizes.includes(Number(el.dataset.size)) ? {value:Number(el.dataset.size)} : false}],
      toDOM: mark => ['span', {'data-size':mark.attrs.value, style:'font-size:'+mark.attrs.value+'px'}, 0] },
  },
});

function makeDocument(body: string, runs?: TextRun[]) {
  const lines: DocumentNode[][] = [[]];
  for (const run of runs ?? [{text:body}]) {
    if (run.sticker) { lines[lines.length-1].push(schema.node('sticker',{id:run.sticker})); continue; }
    const marks: Mark[] = [];
    if (run.bold) marks.push(schema.marks.bold.create());
    if (run.italic) marks.push(schema.marks.italic.create());
    if (run.color) marks.push(schema.marks.color.create({value:run.color}));
    if (run.size) marks.push(schema.marks.size.create({value:run.size}));
    run.text.split('\n').forEach((part,i) => {
      if (i) lines.push([]);
      if (part) lines[lines.length-1].push(schema.text(part,marks));
    });
  }
  return schema.node('doc', null, lines.map(content => schema.node('paragraph', null, content)));
}

function serialize(doc: DocumentNode) {
  const runs: TextRun[] = [];
  doc.forEach((line, _, index) => {
    if (index) runs.push({text:'\n'});
    line.forEach(node => {
      if (node.type === schema.nodes.sticker) { runs.push({text:stickerText(node.attrs.id),sticker:node.attrs.id}); return; }
      const run: TextRun = {text:node.text!};
      for (const mark of node.marks) {
        switch (mark.type.name) {
          case 'bold': run.bold = true; break;
          case 'italic': run.italic = true; break;
          case 'color': run.color = mark.attrs.value; break;
          case 'size': run.size = mark.attrs.value; break;
        }
      }
      runs.push(run);
    });
  });
  const body = runs.map(run=>run.text).join('');
  return { body, textRuns:readTextRuns(runs,body) };
}

const plain = (doc: DocumentNode) => doc.textBetween(0, doc.content.size, '\n');
const bindings = keymap({
  'Mod-b':toggleMark(schema.marks.bold), 'Mod-i':toggleMark(schema.marks.italic),
  'Mod-z':undo, 'Shift-Mod-z':redo, 'Mod-y':redo, Enter:splitBlockKeepMarks, 'Shift-Enter':splitBlockKeepMarks,
});
export type EditorProps = { body:string; textRuns?:TextRun[]; label:string; placeholder:string; autoFocus?:boolean; maxLength?:number; compact?:boolean; disabled?:boolean; submitOnEnter?:boolean;
  onChange:(value:{body:string; textRuns?:TextRun[]})=>void };

function formats(state: EditorState) {
  const {from,to,empty,$from} = state.selection;
  let marks = state.storedMarks ?? $from.marks();
  if (!empty) {
    let common: readonly Mark[] | undefined;
    state.doc.nodesBetween(from,to,node => {
      if (node.isText) common = common ? common.filter(mark=>mark.isInSet(node.marks)) : node.marks;
    });
    marks = common ?? [];
  }
  return { bold:!!schema.marks.bold.isInSet(marks), italic:!!schema.marks.italic.isInSet(marks),
    color:schema.marks.color.isInSet(marks)?.attrs.value ?? '', size:schema.marks.size.isInSet(marks)?.attrs.value ?? '' };
}

export function RichMessageEditor(props: EditorProps) {
  const [tool,setTool] = useState<{kind:'emoji'|'format'; anchor:HTMLButtonElement}>();
  const toolsId = useId();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef(props);
  const [format,setFormat] = useState({bold:false,italic:false,color:'',size:''});
  const [limitHit,setLimitHit] = useState(false);
  useLayoutEffect(() => {
    latest.current = props;
    const editor=view.current;
    if (!editor) return;
    if (editor.editable === !!props.disabled) editor.setProps({editable:()=>!latest.current.disabled});
    if (plain(editor.state.doc) !== props.body) {
      editor.updateState(EditorState.create({schema,doc:makeDocument(props.body,props.textRuns),plugins:editor.state.plugins}));
      setFormat(formats(editor.state)); setLimitHit(false); setTool(undefined);
    }
  }, [props]);
  useLayoutEffect(() => {
    const initial = latest.current;
    const limit = new Plugin({filterTransaction(tr) {
      if (tr.docChanged && plain(tr.doc).length > (latest.current.maxLength ?? POST_LIMIT)) { setLimitHit(true); return false; }
      return true;
    }});
    const editor: EditorView = new EditorView(host.current, {
      state:EditorState.create({schema, doc:makeDocument(initial.body, initial.textRuns), plugins:[history(), bindings, keymap(baseKeymap), limit]}),
      editable:()=>!latest.current.disabled,
      handleKeyDown:(editor,e)=>{
        if(e.key==='Enter' && !e.shiftKey && !e.isComposing && !editor.composing && latest.current.submitOnEnter) {
          e.preventDefault(); editor.dom.closest('form')?.requestSubmit(); return true;
        }
        return false;
      },
      attributes:{role:'textbox','aria-multiline':'true','aria-label':initial.label,spellcheck:'true'},
      dispatchTransaction(tr) {
        const state = editor.state.apply(tr);
        editor.updateState(state);
        setFormat(formats(state));
        if (state.doc !== tr.before) { setLimitHit(false); latest.current.onChange(serialize(state.doc)); }
      },
    });
    view.current = editor;
    setFormat(formats(editor.state));
    if (initial.autoFocus) editor.focus();
    return () => { view.current = null; editor.destroy(); };
  }, []);
  function toggle(name:'bold'|'italic') {
    const editor = view.current;
    if (editor) { toggleMark(schema.marks[name])(editor.state,editor.dispatch); editor.focus(); }
  }
  function apply(name:'color'|'size',value:string|number) {
    const editor = view.current;
    if (!editor) return;
    const {tr,selection} = editor.state;
    const type = schema.marks[name];
    const mark = value ? type.create({value}) : null;
    if (selection.empty) {
      tr.removeStoredMark(type);
      if (mark) tr.addStoredMark(mark);
    } else {
      tr.removeMark(selection.from,selection.to,type);
      if (mark) tr.addMark(selection.from,selection.to,mark);
    }
    editor.dispatch(tr); editor.focus();
  }
  function insert(value:string, sticker?:StickerId) {
    const editor=view.current;
    if (!editor || props.disabled) return;
    const {tr}=editor.state;
    editor.dispatch(sticker ? tr.replaceSelectionWith(schema.node('sticker',{id:sticker})) : tr.insertText(value));
    setTool(undefined); editor.focus();
  }
  function toolButton(kind:'emoji'|'format',label:string) {
    return <button type="button" className="message-tool" title={label} aria-label={label} disabled={props.disabled}
      aria-expanded={tool?.kind===kind} aria-controls={tool?.kind===kind?toolsId:undefined}
      onMouseDown={e=>e.preventDefault()} onClick={e=>setTool(tool?.kind===kind?undefined:{kind,anchor:e.currentTarget})}>
      {kind==='emoji'?<Icon name="smile" size={20}/>:<span>Aa</span>}
    </button>;
  }
  const formatting = <div className="post-formats" role="group" aria-label="正文格式">
      <button type="button" aria-label="加粗" title="加粗（Ctrl / ⌘ B）" aria-pressed={format.bold} onMouseDown={e=>e.preventDefault()} onClick={()=>toggle('bold')}><b>B</b></button>
      <button type="button" aria-label="斜体" title="斜体（Ctrl / ⌘ I）" aria-pressed={format.italic} onMouseDown={e=>e.preventDefault()} onClick={()=>toggle('italic')}><i>I</i></button>
      <select aria-label="字号" value={format.size} onChange={e=>apply('size',Number(e.target.value))}><option value="">默认字号</option>{textSizes.map(size=><option key={size} value={size}>{size} px</option>)}</select>
      <div className="post-inks" role="group" aria-label="文字颜色">
        {[{label:'默认',value:''},...textColors].map(color=><button key={color.label} type="button" aria-label={'文字颜色：'+color.label} title={color.label} aria-pressed={format.color===color.value} onMouseDown={e=>e.preventDefault()} onClick={()=>apply('color',color.value)}><span style={{background:displayTextColor(color.value) ?? 'var(--ui-ink)'}}/></button>)}
      </div>
    </div>;
  return <section className={'post-text-editor'+(props.compact?' compact-editor':'')}>
    {!props.compact && <div className="message-toolbar">{formatting}{toolButton('emoji','表情符号和表情包')}</div>}
    <div className="post-edit-surface" data-placeholder={props.placeholder} data-empty={!props.body} ref={host}/>
    {props.compact && <div className="message-tools">{toolButton('format','文字格式')}{toolButton('emoji','表情符号和表情包')}</div>}
    {tool && <EditorPopover id={toolsId} label={tool.kind==='emoji'?'选择表情':'文字格式'} anchor={tool.anchor} onClose={()=>setTool(undefined)}>
      {tool.kind==='emoji'?<MessageExpressions onEmoji={emoji=>insert(emoji)} onSticker={id=>insert(stickerText(id),id)}/>:formatting}
    </EditorPopover>}
    {limitHit && <small className="post-text-limit" role="status">正文最多可写 {props.maxLength ?? POST_LIMIT} 字。</small>}
  </section>;
}
