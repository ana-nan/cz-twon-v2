import { useLayoutEffect, useRef, type ReactNode } from 'react';

// The top layer lets the same tools open inside a scrolling letter, drawer or dialog.
export function EditorPopover({anchor,onClose,label,children,id}: {
  anchor:HTMLButtonElement; onClose:()=>void; label:string; children:ReactNode; id:string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(()=>{ close.current = onClose; });
  useLayoutEffect(()=>{
    const el = panel.current!;
    el.showPopover();
    function position() {
      const r=anchor.getBoundingClientRect();
      const visual=window.visualViewport;
      const left=visual?.offsetLeft ?? 0, top=visual?.offsetTop ?? 0;
      const right=left+(visual?.width ?? window.innerWidth), bottom=top+(visual?.height ?? window.innerHeight);
      const above=r.top-top-12, below=bottom-r.bottom-12;
      const upwards=above>=220 || above>below;
      el.style.maxHeight=Math.max(48,upwards?above:below)+'px';
      el.style.left=Math.max(left+6,Math.min(r.right-el.offsetWidth,right-el.offsetWidth-6))+'px';
      el.style.top=(upwards?r.top-6-el.offsetHeight:r.bottom+6)+'px';
    }
    function outside(e:Event) {
      if(e.target instanceof Node && !el.contains(e.target) && !anchor.contains(e.target)) close.current();
    }
    function escape(e:KeyboardEvent) {
      if(e.key!=='Escape') return;
      e.preventDefault(); e.stopPropagation(); close.current(); anchor.focus({preventScroll:true});
    }
    const observer=new ResizeObserver(position);
    observer.observe(el); observer.observe(anchor); position();
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('focusin',outside,true);
    document.addEventListener('keydown',escape,true);
    document.addEventListener('scroll',position,true);
    window.visualViewport?.addEventListener('resize',position);
    window.addEventListener('resize',position);
    return ()=>{
      observer.disconnect(); el.hidePopover();
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('focusin',outside,true);
      document.removeEventListener('keydown',escape,true);
      document.removeEventListener('scroll',position,true);
      window.visualViewport?.removeEventListener('resize',position);
      window.removeEventListener('resize',position);
    };
  },[anchor]);
  return <div ref={panel} popover="manual" role="group" aria-label={label} id={id} className="editor-popover">{children}</div>;
}
