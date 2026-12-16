import { el, head, link, button, plate } from './dom.js';

export function renderHero(slot, props) {
  const copy=el('div','hero-copy');
  copy.append(el('div','eyebrow','FILM ROOM  /  LESSON 01'),el('h1','',props.title),el('p','hero-sub',props.subtitle));
  const start=link('Explore the tactics board  ↘','#pitch');start.className='primary';copy.append(start);
  const picture=el('figure','hero-stadium');
  const img=el('img','');img.src=plate;img.alt='Archival aerial photograph of Camp Nou';img.fetchPriority='high';
  picture.append(img,el('div','photo-wash'),el('figcaption','','BARCELONA, ES  /  CAMP NOU, 2009'));
  const strip=el('div','hero-strip');
  for(const {label,value} of props.meta){const stat=el('div','');stat.append(el('span','eyebrow',label),el('strong','',value));strip.append(stat);}
  slot.append(copy,picture,strip);
}

export function renderAnalysis(slot, props) {
  slot.append(head('02 / COACH’S NOTES','The game behind the shape.',props.versionNote));
  const cols=el('div','analysis-grid');
  const lead=el('div','analysis-lead');lead.append(el('div','eyebrow','THE IDEA'),el('p','lead-text',props.overview),el('h3','','Real football vs. FC 25'),el('p','',props.explanation),el('h3','','Start here in FC IQ'),el('p','',props.strategy));
  const lesson=el('div','playbook');
  const controls=el('div','phase-picks');controls.setAttribute('aria-label','Lesson level');controls.setAttribute('role','group');
  const notes=el('div','playbook-notes');
  function fill(advanced){
    beginner.setAttribute('aria-pressed',String(!advanced));expert.setAttribute('aria-pressed',String(advanced));
    notes.replaceChildren(el('h3','',advanced?'Refine your decisions':'First session'));
    const list=el('ol','lesson-list');
    if(advanced){for(const tip of props.tips)list.append(el('li','',tip));}
    else for(const step of props.steps){const li=el('li','');li.append(el('strong','',step.title),el('p','',step.detail));list.append(li);}
    notes.append(list);
  }
  const beginner=button('Beginner',()=>fill(false)),expert=button('Advanced',()=>fill(true));
  controls.append(beginner,expert);lesson.append(controls,notes);fill(false);cols.append(lead,lesson);slot.append(cols);
  const tradeoffs=el('div','tradeoffs');
  for(const [title,items] of [['Where it works',props.pros],['Where it breaks',props.cons]]){const item=el('div','');item.append(el('h3','',title));const list=el('ul','');for(const s of items)list.append(el('li','',s));item.append(list);tradeoffs.append(item);}
  slot.append(tradeoffs);
  for(const [title,items] of [['Common mistakes',props.mistakes.map(m=>[m.mistake,m.fix])],['Evidence & interpretation',props.evidence.map(e=>[e.basis,e.claim])]]){
    const details=el('details','lesson-details');details.append(el('summary','',title));
    for(const [key,value] of items){const p=el('p','');p.append(el('strong','',`${key} `),document.createTextNode(value));details.append(p);}
    slot.append(details);
  }
  slot.append(el('p','muted provenance',props.provenance));
}

export function renderVisuals(slot, props) {
  slot.append(head('05 / VISUAL REFERENCES',props.label,'Archival context, separate from the illustrative tactics board.'));
  for(const image of props.images){
    const fig=el('figure','archive');const img=el('img','');
    const isCampNou=image.thumb === 'https://upload.wikimedia.org/wikipedia/commons/f/fc/Camp_Nou_aerial_%28cropped%29.jpg';
    img.src=isCampNou ? plate : image.thumb;img.alt=image.title;img.loading='lazy';
    if(isCampNou){img.width=1826;img.height=1186;}
    const cap=el('figcaption','');cap.append(el('strong','',image.title),el('span','',`${image.author} · archival photo; cropped and tinted in the briefing`),link('Wikimedia Commons ↗',image.page,true));
    if(image.licenseUrl) cap.append(link(image.license,image.licenseUrl,true));
    fig.append(img,cap);slot.append(fig);
  }
}

export function renderVideo(slot, props, context) {
  slot.append(head('04 / FILM LIBRARY','Video discovery.'));
  const body=el('div','video-body');slot.append(body);
  if(props.status !== 'ok'){
    const symbol=el('div','video-glyph','▷');symbol.setAttribute('aria-hidden','true');
    body.append(symbol,el('h3','','Video search unavailable'),el('p','',props.reason||'There are no verified results.'),el('p','search-query',`Search: ${props.query}`),button('Retry video discovery',context.retry));return;
  }
  const player=el('div','video-player'),list=el('div','video-list');body.append(player,list);
  for(const video of props.videos){
    const b=button(`Play: ${video.title}`,()=>{
      const frame=el('iframe','');frame.src=`https://www.youtube-nocookie.com/embed/${video.id}`;frame.title=video.title;frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
      player.replaceChildren(frame,el('p','muted','If playback is restricted or unavailable, try another result or use its source link.'));
    });
    const card=el('div','video-result'),img=el('img','');img.src=video.thumbnail;img.alt='';img.loading='lazy';card.append(img,b,el('span','',video.channel),link('Source on YouTube ↗',`https://www.youtube.com/watch?v=${video.id}`,true));list.append(card);
  }
}

export function renderSources(slot, props) {
  slot.append(head('06 / REFERENCE DESK','Sources & notes.'));
  for(const item of props.items){const p=el('p','');p.append(link(`${item.title} ↗`,item.url,true),el('span','muted',` — ${item.source}`));slot.append(p);}
  slot.append(el('p','muted','Independent coaching material. Not affiliated with FC Barcelona or Electronic Arts.'));
}
