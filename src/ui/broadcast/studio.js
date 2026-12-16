import { gsap } from 'gsap';
import { assertBlock, EXAMPLE, generate, searchVideo } from '../../../uix-maker/engine/academy.js';
import { validateLayout } from '../../../uix-maker/engine/schema.js';
import { createVideoProvider, unavailable } from '../../../uix-maker/adapters/video.js';
import { el, link, reducedMotion } from './dom.js';
import { renderPitch } from './pitch.js';
import { renderController } from './controller.js';
import { renderHero, renderAnalysis, renderVisuals, renderVideo, renderSources } from './editorial.js';

const renderers = new Map(Object.entries({ Hero:renderHero, Diagram:renderPitch, Analysis:renderAnalysis, Controls:renderController, ImagePillar:renderVisuals, VideoPillar:renderVideo, Sources:renderSources }));
const labels = {briefing:'Briefing',pitch:'Tactics board',lesson:'Coach’s notes',controller:'Input lab',video:'Film library',visuals:'Visual references',references:'Sources'};

export function mountAcademy(root, { videoProvider = createVideoProvider() } = {}) {
  const top=el('header','site-head'),wrap=el('div','top-inner');
  const brand=link('','#briefing');brand.className='brand';
  const mark=el('span','brand-mark');mark.setAttribute('aria-hidden','true');
  const brandText=el('span','');brandText.append(el('strong','','AIGAMERIA'),el('small','','COACH ACADEMY'));brand.append(mark,brandText);
  const nav=el('nav','main-nav');nav.setAttribute('aria-label','Lesson sections');
  for(const id of ['pitch','lesson','controller','video'])nav.append(link(labels[id],`#${id}`));
  const ask=el('details','ask-box'); const summary=el('summary','chip ask-toggle','Ask the coach');
  const form=el('form','ask-form'),label=el('label','','What do you want to practice?');label.htmlFor='coach-question';
  const input=el('input','');input.id='coach-question';input.required=true;input.maxLength=240;input.value=EXAMPLE;
  const submit=el('button','primary small','Open lesson');submit.type='submit';
  const error=el('p','form-error');error.setAttribute('role','alert');
  form.append(label,input,submit,error);ask.append(summary,form);
  wrap.append(brand,nav,ask);top.append(wrap);
  const main=el('main','studio');main.setAttribute('aria-label','EA Sports FC coaching studio');
  const edition=el('div','edition');edition.append(el('span','eyebrow','01 / FOOTBALL LAB'),el('span','','EA SPORTS FC 25'),el('span','edition-tail','PETROS UIX STUDIO'));
  const status=el('div','studio-status');status.setAttribute('role','status');
  const videoStatus=el('div','sr-only');videoStatus.setAttribute('role','status');
  const blocks=el('div','studio-blocks');
  const foot=el('footer','site-foot');foot.append(el('strong','','AIGAMERIA'),el('span','','Built with PETROS UIX Maker · Football Academy'));
  main.append(edition,blocks,status,videoStatus,foot);root.replaceChildren(top,main);
  let run, cleanup=[], currentSlots=new Map(), context, entryTimeline;

  function paint(spec){
    assertBlock(spec);
    const slot=currentSlots.get(spec.id), render=renderers.get(spec.component);
    if (!slot || !render) throw new Error('No renderer for this block');
    slot.replaceChildren();slot.removeAttribute('aria-busy');
    const dispose=render(slot,spec.props,context);
    if(dispose)cleanup.push(dispose);
    if(spec.id==='briefing'&&!reducedMotion()){
      entryTimeline=gsap.timeline();
      entryTimeline.from(slot.querySelector('.hero-copy h1'),{y:22,opacity:0,duration:.6,ease:'power3.out'})
        .from(slot.querySelector('.hero-stadium img'),{scale:1.055,duration:1.05,ease:'power2.out'},0)
        .from(slot.querySelector('.hero-strip'),{y:7,opacity:0,duration:.4,ease:'power2.out'},.18);
    } else if (!reducedMotion() && slot.getBoundingClientRect().top < innerHeight){
      const reveal=gsap.from(slot,{opacity:.25,y:8,duration:.42,ease:'power2.out',clearProps:'opacity,transform'});
      cleanup.push(()=>reveal.kill());
    }
  }
  function revealFocus(id){
    const target=currentSlots.get(id);
    const heading=target?.querySelector('h2');
    if(!heading)return;
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:'instant'});
  }
  function install(event){
    if(validateLayout(event.layout).length)throw new Error('Invalid layout');
    for(const dispose of cleanup)dispose();cleanup=[];entryTimeline?.kill();
    currentSlots=new Map();
    blocks.dataset.template=event.layout.template;
    blocks.dataset.intent=event.intent.type;
    blocks.dataset.game=event.game;
    const elements=event.layout.slots.map(slot=>{
      const e=el('section',`uix-section section-${slot.id}`);e.id=slot.id;e.dataset.component=slot.component;
      if(slot.pillar)e.dataset.pillar=slot.pillar;
      e.setAttribute('aria-label',labels[slot.id]);e.setAttribute('aria-busy','true');
      e.append(el('p','placeholder-copy',`Loading ${labels[slot.id].toLowerCase()}…`));currentSlots.set(slot.id,e);return e;
    });
    blocks.replaceChildren(...elements);
    context={phase:event.phase,drill:event.drill,retry:async click=>{
      const slot=currentSlots.get('video');
      const retryController=new AbortController();
      cleanup.push(()=>retryController.abort());
      click.currentTarget.disabled=true;
      click.currentTarget.textContent='Checking…';
      videoStatus.textContent='Checking the video provider.';
      slot.setAttribute('aria-busy','true');
      let props;
      try{props=await searchVideo(videoProvider,event.query,retryController.signal);}catch{props=unavailable(event.query);}
      if(slot!==currentSlots.get('video') || retryController.signal.aborted)return;
      paint({id:'video',component:'VideoPillar',props});
      videoStatus.textContent=props.status==='ok' ? 'Video results are ready.' : `Video search unavailable. ${props.reason??''}`;
      currentSlots.get('video').querySelector('button')?.focus({preventScroll:true});
    }};
  }
  async function start(request, fromForm=false){
    run?.abort();const controller=new AbortController();run=controller;
    status.textContent='Opening your lesson…';status.dataset.stage='Loading';error.textContent='';
    submit.disabled=true;
    let destination;
    const pending=[];
    try{
      for await (const event of generate(request,{videoProvider,signal:controller.signal})){
        if(run!==controller) return;
        if(event.type==='stage'){
          status.dataset.stage=event.name;status.textContent=`${event.name} · ${event.detail}`;
        }else if(event.type==='layout'){
          install(event);
          if(fromForm){ask.open=false;destination=event.destination;}
        }else if(event.type==='block'){
          paint(event.block);
          if(event.block.id===destination)revealFocus(destination);
        }
        else if(event.type==='resource') pending.push(event.event.then(result=>{if(run===controller&&!controller.signal.aborted)paint(result.block);}).catch(()=>{
          if(run===controller&&!controller.signal.aborted)paint({id:'video',component:'VideoPillar',props:unavailable(event.query)});
        }));
      }
      await Promise.all(pending);
      if(run===controller && location.hash && !fromForm) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }catch(err){
      if(run!==controller||controller.signal.aborted)return;
      status.dataset.stage='Unavailable';status.textContent='Lesson could not be opened.';
      error.textContent=err.message;ask.open=true;input.focus();
    }finally{if(run===controller)submit.disabled=false;}
  }
  form.addEventListener('submit',e=>{e.preventDefault();start(input.value.trim(),true);});
  start(EXAMPLE);
  return ()=>{run?.abort();run=null;entryTimeline?.kill();for(const dispose of cleanup)dispose();root.replaceChildren();};
}
