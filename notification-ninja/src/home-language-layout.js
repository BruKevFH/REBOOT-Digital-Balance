import {translateForLanguage} from './i18n.js';

// Intrinsic grid sizing reserves the larger authored DE/EN copy at the actual
// font, width and text zoom. No measured pixel heights, resize loops or fades.
const targets=[
 '.portal-nav-label','.nav-links a','.hero-content>.eyebrow','.hero-copy','.hero-note',
 '.access-choices>a','.access-choices>button','.home-auth-state','.art-tag',
 '.section .eyebrow','.section h2','.section-heading p','.situation-head h3',
 '.situation-card>p','.context-cta>span:first-child','.small-note','.section-lead',
 '.step h3','.step p','.balance-note p','.access-strip>span','.callout .eyebrow',
 '.callout h2','.callout p','.callout-actions>a','.project-info summary',
 '.project-info h2','.project-info p','footer>span','.footer-links>a'
].join(',');

function variant(nodes,locale){
 const host=document.createElement('nn-home-copy');
 host.className='home-locale-reserve';host.lang=locale;
 host.setAttribute('aria-hidden','true');host.setAttribute('inert','');host.setAttribute('translate','no');
 for(const node of nodes)host.append(node.cloneNode(true));
 const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT);
 while(walker.nextNode())walker.currentNode.nodeValue=translateForLanguage(walker.currentNode.nodeValue,locale);
 for(const element of host.querySelectorAll('[id]'))element.removeAttribute('id');
 return host;
}

export function reserveHomeCopy(element,{variants}={}){
 if(!element||element.querySelector(':scope>nn-home-copy.home-locale-live'))return;
 const nodes=[...element.childNodes];
 const live=document.createElement('nn-home-copy');live.className='home-locale-live';
 live.append(...nodes);element.classList.add('home-locale-slot');element.append(live);
 for(const locale of ['de','en']){
  if(variants){
   const template=document.createElement('template');template.innerHTML=variants[locale];
   element.append(variant([...template.content.childNodes],locale));
  }else element.append(variant(nodes,locale));
 }
}

/** Call before localization, or immediately after inserting authored DE copy. */
export function reserveHomeLanguageLayout(root=document){
 if(root.matches?.(targets))reserveHomeCopy(root);
 for(const element of root.querySelectorAll(targets))reserveHomeCopy(element);
}
