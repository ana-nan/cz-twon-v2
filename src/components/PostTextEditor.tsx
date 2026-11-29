import { lazy, Suspense } from 'react';
import type { EditorProps } from './RichMessageEditor';

const Editor = lazy(() => import('./RichMessageEditor').then(module => ({default:module.RichMessageEditor})));

export function PostTextEditor(props: EditorProps) {
  return <Suspense fallback={<div role="status" className="editor-loading" style={{minHeight:props.compact?36:180}}>正在打开编辑器…</div>}><Editor {...props}/></Suspense>;
}
