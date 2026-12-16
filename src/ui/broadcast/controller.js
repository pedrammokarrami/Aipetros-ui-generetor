import { el, svg, head, button } from './dom.js';

const labels = {ps:{l2:'L2',r2:'R2',l1:'L1',r1:'R1',ls:'LS',rs:'RS',south:'✕',east:'○',west:'□',north:'△'},xbox:{l2:'LT',r2:'RT',l1:'LB',r1:'RB',ls:'LS',rs:'RS',south:'A',east:'B',west:'X',north:'Y'}};
const spoken={ps:{south:'Cross',east:'Circle',west:'Square',north:'Triangle'},xbox:{},shared:{ls:'Left stick',rs:'Right stick'}};
const pos = {ps:{ls:[113,116],rs:[207,116]},xbox:{ls:[82,78],rs:[183,115]}};
const fixed = {l2:[81,16],r2:[239,16],l1:[79,39],r1:[241,39],west:[216,86],north:[242,63],east:[268,86],south:[242,110]};

export function renderController(slot, props, context) {
  slot.append(head('03 / INPUT LAB','Train the inputs.', 'Choose a drill to see the combination. Select a button on the diagram to see what it does in a match.'));
  const body=el('div','control-grid'), pad=el('div','controller-panel'), board=el('div','pad-board');
  const switches=el('div','platform-picks'); switches.setAttribute('role','group');switches.setAttribute('aria-label','Controller platform');
  const padDetail=el('div','pad-detail');padDetail.setAttribute('aria-live','polite');
  pad.append(switches,board,padDetail);
  const guide=el('div','drill-panel'), picks=el('div','phase-picks'); picks.setAttribute('role','group');picks.setAttribute('aria-label','Controller drill');
  const card=el('div','drill-note');card.setAttribute('aria-live','polite');guide.append(picks,card);
  const exercises=el('div','exercises');exercises.append(el('div','eyebrow','TAKE IT INTO KICK-OFF'));guide.append(exercises);
  const note=el('p','muted control-note',props.note);body.append(pad,guide);slot.append(body,note);
  let platform='ps', selected=context.drill ?? 0, inspected=null;
  const platformButtons=new Map(), drillButtons=[];
  const bindings=new Map(props.bindings.flatMap(binding=>(binding.pad??[]).map(key=>[key,binding.action])));
  for(const p of props.platforms.filter(p=>p==='ps'||p==='xbox')){
    const b=button(p==='ps'?'PlayStation':'Xbox',()=>{platform=p;draw();update();});platformButtons.set(p,b);switches.append(b);
  }
  props.combos.forEach((combo,i)=>{const b=button(combo.name,()=>{selected=i;inspected=null;update();});picks.append(b);drillButtons.push(b);});
  const keys = new Map();
  function draw(){
    keys.clear();
    const drawing=svg('svg',{viewBox:'0 0 320 183','aria-label':platform==='ps'?'PlayStation controller':'Xbox controller'});
    const d=platform==='ps'?'M65 31Q51 35 44 60L25 127Q13 165 37 171Q53 176 81 143L99 132H221L239 143Q267 176 283 171Q307 165 295 127L276 60Q269 35 255 31Z':'M63 35Q48 42 44 57L21 135Q14 163 35 169Q53 174 78 142L95 131Q160 143 225 131L242 142Q267 174 285 169Q306 163 299 135L276 57Q272 42 257 35Q237 24 214 38H106Q83 24 63 35Z';
    drawing.append(svg('path',{d,class:'pad-shell'}));
    drawing.append(svg('rect',{x:platform==='ps'?115:140,y:47,width:platform==='ps'?90:40,height:platform==='ps'?32:21,rx:6,class:'pad-inlay'}));
    const [dx,dy]=platform==='ps'?[77,82]:[119,114];
    drawing.append(svg('path',{d:`M${dx-6} ${dy-15}h12v9h9v12h-9v9h-12v-9h-9v-12h9z`,class:'pad-inlay'}));
    for(const [key,[x,y]] of Object.entries({...fixed,...pos[platform]})){
      const label=labels[platform][key];
      const g=svg('g',{transform:`translate(${x} ${y})`,tabindex:'0',role:'button','data-input':key,'aria-label':spoken[platform][key]??spoken.shared[key]??label,class:'pad-key'});
      g.append(/^[lr][12]$/.test(key) ? svg('rect',{x:-21,y:-9,width:42,height:18,rx:7}) : svg('circle',{r:key.endsWith('s')?15:11.5}));
      g.append(svg('text',{'text-anchor':'middle',dy:3.5},label));
      const inspect=()=>{inspected=key;update();};
      g.addEventListener('click',inspect);g.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();inspect();}});
      keys.set(key,g);drawing.append(g);
    }
    board.replaceChildren(drawing);
  }
  function sequence(chords){return (chords??[]).map(c=>c.split('+').map(k=>labels[platform][k]).join(' + ')).join('  →  ');}
  function update(){
    const drill=props.combos[selected], active=new Set((drill.pad??[]).flatMap(c=>c.split('+')));
    for(const [id,b] of platformButtons)b.setAttribute('aria-pressed',String(id===platform));
    drillButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
    for(const [key,g] of keys){g.classList.toggle('in-combo',active.has(key));g.setAttribute('aria-pressed',String(key===inspected));}
    padDetail.replaceChildren(el('strong','',inspected ? (spoken[platform][inspected]??spoken.shared[inspected]??labels[platform][inspected]) : 'Explore the controller'),el('p','',inspected ? bindings.get(inspected) : 'Highlighted buttons are used in the selected drill.'));
    card.replaceChildren(el('div','eyebrow',`DRILL 0${selected+1}`),el('h3','',drill.name),el('kbd','',sequence(drill.pad)),el('p','',drill.note));
    for(const old of exercises.querySelectorAll('details'))old.remove();
    for(const ex of props.exercises){const d=el('details','');d.append(el('summary','',ex.name),el('kbd','',sequence(ex.pad)),el('p','',ex.goal));exercises.append(d);}
  }
  draw();update();
}
