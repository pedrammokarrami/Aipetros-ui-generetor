import { gsap } from 'gsap';
import { el, svg, button, head, reducedMotion } from './dom.js';

const X = x => 32 + x * 7.36;
const Y = y => 32 + y * 4.56;
const point = p => [X(p.x), Y(p.y)];
const place = (node, p) => node.setAttribute('transform', `translate(${point(p).join(' ')})`);
const two = n => String(n).padStart(2, '0');

function field() {
  const drawing = svg('svg',{viewBox:'0 0 800 520','aria-label':'Interactive football pitch, attacking left to right'});
  const defs = svg('defs');
  const marker = svg('marker',{id:'pass-arrow',markerWidth:6,markerHeight:6,refX:5,refY:3,orient:'auto'});
  marker.append(svg('path',{d:'M0 0L6 3 0 6Z',fill:'#e5f66e'}));
  defs.append(marker); drawing.append(defs);
  drawing.append(svg('rect',{width:800,height:520,fill:'#173b30'}));
  for(let i=0;i<12;i++) drawing.append(svg('rect',{x:32+i*61.333,y:32,width:61.333,height:456,fill:i%2?'#205240':'#215946'}));
  const lines = svg('g',{fill:'none',stroke:'#eaf7e1','stroke-opacity':'.48','stroke-width':1.5});
  const rect=(x,y,width,height)=>lines.append(svg('rect',{x,y,width,height}));
  rect(32,32,736,456); rect(32,124,117,272); rect(651,124,117,272); rect(32,198,39,124); rect(729,198,39,124);
  rect(19,225,13,70); rect(768,225,13,70);
  lines.append(svg('path',{d:'M400 32V488 M149 212a65 65 0 0 1 0 96 M651 212a65 65 0 0 0 0 96'}),svg('circle',{cx:400,cy:260,r:62}),svg('path',{d:'M32 44a12 12 0 0 0 12-12 M756 32a12 12 0 0 0 12 12 M32 476a12 12 0 0 1 12 12 M756 488a12 12 0 0 1 12-12'}));
  for(const x of [110,400,690]) lines.append(svg('circle',{cx:x,cy:260,r:2.8,fill:'#eaf7e1'}));
  drawing.append(lines);
  return drawing;
}

export function renderPitch(slot, props, context) {
  slot.append(head('01 / THE TACTICS BOARD','Make the right run.', 'Pick a phase, play the pattern, then select any position to see its job.'));
  const toolbar=el('div','phase-picks'); toolbar.setAttribute('role','group'); toolbar.setAttribute('aria-label','Tactical phase');
  const grid=el('div','board-grid');
  const stage=el('div','pitch-stage');
  const hud=el('div','pitch-hud'),direction=el('span',''); hud.append(el('span','light-dot',' TACTICAL CAM'),direction);
  const drawing=field(), overlays=svg('g',{'aria-hidden':'true'}), players=svg('g'), ball=svg('circle',{r:5,fill:'#fff',stroke:'#142419','stroke-width':2,'pointer-events':'none','aria-hidden':'true'});
  drawing.append(overlays,players,ball); stage.append(hud,drawing);
  const transport=el('div','transport');
  const play=button('Play pattern',run,'primary small');
  const paused=button('Pause',()=>{if(!timeline)return; if(timeline.paused()){timeline.resume();paused.textContent='Pause';}else{timeline.pause();paused.textContent='Resume';}},'chip'); paused.disabled=true;
  const reset=button('Reset',()=>preview(),'chip');
  const progress=el('progress','');progress.max=1;progress.value=0;progress.setAttribute('aria-label','Pattern playback');
  transport.append(play,paused,reset,progress); stage.append(transport);
  const report=el('aside','pitch-report');
  const label=el('div','eyebrow'),title=el('h3',''),cue=el('p','');
  const metrics=el('div','metrics'); metrics.setAttribute('aria-label','Diagram counts, not match statistics');
  const selected=el('div','player-note'); selected.setAttribute('aria-live','polite');
  const roleList=el('div','role-list');roleList.setAttribute('aria-label','Select a pitch position');roleList.setAttribute('role','group');
  report.append(label,title,cue,metrics,selected,roleList); grid.append(stage,report);
  const footer=el('div','board-foot');footer.append(el('span','route-key','Pass'),el('span','run-key','Player movement'),el('p','',props.caption));
  slot.append(toolbar,grid,footer);
  const base=new Map(props.nodes.map(n=>[n.id,n]));
  const markers=new Map(), roleButtons=new Map();
  let active=context.phase ?? 0, focus='dm', timeline, paths=[], positions, moved, first;
  const phaseButtons=props.patterns.map((phase,i)=>{
    const b=button(`${two(i+1)}  ${phase.title}`,()=>{active=i;preview();});toolbar.append(b);return b;
  });
  for(const n of props.nodes){
    const group=svg('g',{tabindex:'0',role:'button','aria-label':n.kind,'data-player':n.id,class:'pitch-player'});
    group.append(svg('circle',{r:20,class:'player-hit'}),svg('circle',{r:15,class:'player-disc'}),svg('text',{'text-anchor':'middle',dy:4},n.label));
    group.addEventListener('click',()=>select(n.id));
    group.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();select(n.id);}});
    markers.set(n.id,group); players.append(group);
    const b=button(n.label,()=>select(n.id),'role-chip'); b.setAttribute('aria-label',`View ${n.kind.toLowerCase()}`);roleButtons.set(n.id,b);roleList.append(b);
  }
  function select(id){
    focus=id;
    for(const [key,node] of markers){node.setAttribute('aria-pressed',String(key===id));roleButtons.get(key).setAttribute('aria-pressed',String(key===id));}
    const node=base.get(id),phase=props.patterns[active];
    const action=phase.passes.filter(p=>p.from===id||p.to===id).map(p=>`${base.get(p.from).kind} → ${base.get(p.to).kind}`).join(' · ');
    const destination=phase.moves.find(m=>m.id===id);
    const positionHint=destination ? `Moves ${destination.x > node.x + 2 ? 'upfield' : destination.x < node.x - 2 ? 'back toward goal' : 'across the pitch'}${destination.y < node.y - 4 ? ' toward the left' : destination.y > node.y + 4 ? ' toward the right' : ''}.` : 'Holds the starting position.';
    selected.replaceChildren(el('div','eyebrow',`${node.label} / PLAYER ROLE`),el('strong','',node.kind),el('p','',node.detail),el('small','',`${positionHint}${action ? ` Pass: ${action}.` : ''}`));
  }
  function makePath(a,b,kind){
    const [x,y]=point(a),[u,v]=point(b),length=Math.hypot(u-x,v-y)||1,dx=(u-x)/length,dy=(v-y)/length;
    const path=svg('path',{d:`M${x+dx*16} ${y+dy*16}L${u-dx*18} ${v-dy*18}`,class:kind});
    if(kind==='pass-path')path.setAttribute('marker-end','url(#pass-arrow)');
    overlays.append(path); return path;
  }
  function setMetric(value,caption,max){
    const metric=el('div','metric');const meter=el('meter','');meter.min=0;meter.max=max;meter.value=value;meter.setAttribute('aria-label',caption);
    metric.append(el('b','',two(value)),el('span','',caption),meter);metrics.append(metric);
  }
  function preview(){
    timeline?.kill();timeline=null;
    stage.dataset.playback='idle';progress.value=0;play.textContent='Play pattern';paused.textContent='Pause';paused.disabled=true;
    const phase=props.patterns[active];
    phaseButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
    label.textContent=`PATTERN ${two(active+1)} / ${two(props.patterns.length)}`; title.textContent=phase.title;cue.textContent=phase.cue;
    direction.textContent=active < 2 ? '4–3–3  /  ATTACK →' : '4–3–3  /  OUT OF POSSESSION';
    moved=new Map(phase.moves.map(m=>[m.id,m]));
    positions=new Map(props.nodes.map(n=>[n.id,moved.get(n.id)??n]));
    overlays.replaceChildren();
    const z=phase.zone;
    overlays.append(svg('rect',{x:X(z.x),y:Y(z.y),width:7.36*z.w,height:4.56*z.h,rx:6,class:'pitch-zone'}),svg('text',{x:X(z.x)+8,y:Y(z.y)+15,class:'zone-label'},z.label));
    for(const [id,p] of moved){if(Math.hypot(p.x-base.get(id).x,p.y-base.get(id).y)>4)makePath(base.get(id),p,'run-path');}
    paths=phase.passes.map(p=>makePath(positions.get(p.from),positions.get(p.to),'pass-path'));
    for(const [id,node] of markers)place(node,base.get(id));
    first=phase.passes[0]?.from;ball.style.visibility=first?'visible':'hidden';if(first)place(ball,base.get(first));
    metrics.replaceChildren();setMetric(phase.passes.length,'Passes / diagram',4);setMetric(moved.size,'Players moving',props.nodes.length);
    select(focus);
  }
  function finish(){progress.value=1;stage.dataset.playback='complete';paused.disabled=true;play.textContent='Replay pattern';}
  function run(){
    preview();const phase=props.patterns[active];
    if(reducedMotion()){
      for(const [id,node] of markers)place(node,positions.get(id));
      if(first)place(ball,positions.get(phase.passes.at(-1).to));
      finish();return;
    }
    stage.dataset.playback='playing';paused.disabled=false;play.textContent='Restart pattern';
    timeline=gsap.timeline({onUpdate:()=>{if(timeline)progress.value=timeline.progress();},onComplete:finish});
    for(const [id,end] of moved){
      const start=base.get(id),p={x:start.x,y:start.y};
      const update=()=>{place(markers.get(id),p);if(id===first)place(ball,p);};
      timeline.to(p,{x:end.x,y:end.y,duration:.85,ease:'power2.inOut',onUpdate:update},0);
    }
    phase.passes.forEach(({from,to},i)=>{
      const start=positions.get(from),end=positions.get(to),p={x:start.x,y:start.y};
      const path=paths[i], length=path.getTotalLength();
      const at=.85+i*.65;
      const stroke={remaining:length};
      path.setAttribute('stroke-dasharray',`${length} ${length}`);
      path.setAttribute('stroke-dashoffset',length);
      path.setAttribute('visibility','hidden');
      timeline.to(stroke,{remaining:0,duration:.48,ease:'none',onUpdate:()=>{
        path.setAttribute('visibility','visible');
        path.setAttribute('stroke-dashoffset',stroke.remaining);
      }},at);
      timeline.to(p,{x:end.x,y:end.y,duration:.55,ease:'power1.inOut',onUpdate:()=>place(ball,p)},at);
    });
  }
  preview();
  return ()=>timeline?.kill();
}
