/** Patch trusted, already escaped UI templates without replacing live controls. */
export function patchViewMarkup(container,markup){
  if(!container?.ownerDocument)return;
  const doc=container.ownerDocument,template=doc.createElement('template');template.innerHTML=String(markup);
  const view=doc.defaultView,windowScroll=view?{left:view.scrollX,top:view.scrollY}:null;
  const active=doc.activeElement,scroll=[container,...container.querySelectorAll('*')].filter(n=>n.scrollTop||n.scrollLeft).map(n=>[n,n.scrollTop,n.scrollLeft]);
  const drafts=[...container.querySelectorAll('input,textarea,select')].map(n=>({node:n,value:n.value,checked:n.checked,start:n.selectionStart,end:n.selectionEnd,direction:n.selectionDirection,selected:n.tagName==='SELECT'?[...n.options].filter(o=>o.selected).map(o=>o.value):null}));
  const keys=new WeakMap();
  function key(node){
    if(node?.nodeType!==1)return '';
    if(keys.has(node))return keys.get(node);
    const own=node.id||node.getAttribute('data-view-key')||(node.matches('input,textarea,select')?node.getAttribute('name'):'')||(node.tagName==='OPTION'?node.getAttribute('value'):'');
    if(own){const value=`${node.namespaceURI}:${node.nodeName}:${own}`;keys.set(node,value);return value;}
    // Form rows keep their live control when an optional notice is inserted above.
    const controls=node.querySelectorAll('input[id],textarea[id],select[id],input[name],textarea[name],select[name]'),control=controls.length===1?controls[0]:null;
    const value=control?`${node.namespaceURI}:${node.nodeName}:control:${control.id||control.name}`:'';keys.set(node,value);return value;
  }
  function sync(parent,target){
    const next=[...target.childNodes],existing=new Map([...parent.childNodes].map(n=>[key(n),n]).filter(([k])=>k));
    for(let i=0;i<next.length;i++){
      const fresh=next[i];let live=parent.childNodes[i];
      // Most artwork and controls are unchanged: keep that subtree intact.
      if(live?.isEqualNode(fresh))continue;
      const freshKey=key(fresh);
      if(freshKey){const retained=existing.get(freshKey);if(retained?.parentNode===parent){if(retained!==live)parent.insertBefore(retained,live||null);live=retained;}else{parent.insertBefore(fresh.cloneNode(true),live||null);continue;}}
      else if(key(live)){parent.insertBefore(fresh.cloneNode(true),live);continue;}
      if(!live){parent.append(fresh.cloneNode(true));continue;}
      if(live.isEqualNode(fresh))continue;
      if(live.nodeType!==fresh.nodeType||live.nodeName!==fresh.nodeName||live.namespaceURI!==fresh.namespaceURI){live.replaceWith(fresh.cloneNode(true));continue;}
      if(live.nodeType===3){if(live.nodeValue!==fresh.nodeValue)live.nodeValue=fresh.nodeValue;continue;}
      if(live.nodeType!==1)continue;
      for(const attr of [...live.attributes])if(!(live.tagName==='DETAILS'&&attr.name==='open')&&!fresh.hasAttributeNS(attr.namespaceURI,attr.localName))live.removeAttributeNS(attr.namespaceURI,attr.localName);
      for(const attr of fresh.attributes)if(!(live.tagName==='DETAILS'&&attr.name==='open')&&live.getAttributeNS(attr.namespaceURI,attr.localName)!==attr.value)live.setAttributeNS(attr.namespaceURI,attr.name,attr.value);
      sync(live,fresh);
    }
    while(parent.childNodes.length>next.length)parent.lastChild.remove();
  }
  sync(container,template.content);
  for(const d of drafts)if(d.node.isConnected){
    if(d.selected){const values=new Set(d.selected);for(const option of d.node.options)option.selected=values.has(option.value);}
    else if(d.node.value!==d.value)d.node.value=d.value;
    if(typeof d.checked==='boolean'&&d.node.checked!==d.checked)d.node.checked=d.checked;
    if(d.node===active&&d.start!==null)try{d.node.setSelectionRange(d.start,d.end,d.direction);}catch{}
  }
  for(const [node,top,left] of scroll)if(node.isConnected){if(node.scrollTop!==top)node.scrollTop=top;if(node.scrollLeft!==left)node.scrollLeft=left;}
  if(windowScroll&&(view.scrollX!==windowScroll.left||view.scrollY!==windowScroll.top))view.scrollTo({...windowScroll,behavior:'instant'});
  if(active?.isConnected&&doc.activeElement!==active)active.focus({preventScroll:true});
}
