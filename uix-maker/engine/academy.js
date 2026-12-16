import { GenreDetector } from '../../src/engine/GenreDetector.js';
import { IntentClassifier } from '../../src/engine/IntentClassifier.js';
import { validateLayout, validateBlock } from './schema.js';
import { createVideoProvider, unavailable } from '../adapters/video.js';

export const EXAMPLE = 'Teach me Barcelona attacking tactics in EA Sports FC';
export const layout = {template:'sports-broadcast', slots:[
  {id:'briefing',component:'Hero'}, {id:'pitch',component:'Diagram',pillar:'B'},
  {id:'lesson',component:'Analysis',pillar:'C'}, {id:'controller',component:'Controls',pillar:'D'},
  {id:'video',component:'VideoPillar',pillar:'A'}, {id:'visuals',component:'ImagePillar',pillar:'B'},
  {id:'references',component:'Sources'},
]};
const byId = new Map(layout.slots.map(slot => [slot.id, slot]));

export function assertBlock(block) {
  const errors = validateBlock(block);
  if (byId.get(block?.id)?.component !== block?.component) errors.push('Component does not match its slot');
  if (errors.length) throw new Error(errors.join('; '));
  return block;
}

export async function* generate(request, {videoProvider = createVideoProvider(), signal} = {}) {
  if (typeof request !== 'string' || !request.trim() || request.length > 240) throw new Error('Enter a football question of up to 240 characters.');
  yield {type:'stage', name:'Understanding', detail:'Checking the game and learning objective.'};
  let game;
  try { game = await new GenreDetector().analyze(request); } catch { throw new Error('This edition covers EA Sports FC. Include “EA Sports FC” in your question.'); }
  if (game.metadata.id !== 'eafc') throw new Error('This edition covers EA Sports FC. The other academies are not available here.');
  const intent = await new IntentClassifier().classify(request, game);
  if (validateLayout(layout).length) throw new Error('Invalid academy layout');
  const phase = /\b(press|pressing|counter.press)\b/i.test(request) && !/\b(beat|break|escape|play through)(?:\s+\w+){0,3}\s+(the )?press\b/i.test(request) ? 2 : /defensive reset|defensive organization|defend|jockey/i.test(request) ? 3 : /wing|wide attack|cutback/i.test(request) ? 1 : 0;
  const drill = /skill|fake shot/i.test(request) ? 3 : /defend|jockey/i.test(request) ? 2 : /shoot|finesse/i.test(request) ? 1 : 0;
  const destination = intent.type === 'control-training' || /shoot|finesse/i.test(request) ? 'controller' : 'pitch';
  const topic = intent.topic.replace(/^barcelona(?:['’]s)?\b\s*/i,'');
  const query = ['EA Sports FC 25 Barcelona',topic].filter(Boolean).join(' ').slice(0, 200);
  yield {type:'layout', layout, game:game.gameName, intent, phase, drill, destination, query};
  const block = (id, props) => ({type:'block', block:assertBlock({id, component:byId.get(id).component, props})});
  yield block('briefing', {
    kicker:'AIGAMERIA COACH ACADEMY', title:'Barcelona tactics', subtitle:'Build through pressure, find the free player, and turn a 4-3-3 into chances in EA Sports FC 25.',
    meta:[{label:'GAME EDITION',value:'EA Sports FC 25'},{label:'BASE SHAPE',value:'4–3–3'},{label:'TRAINING LEVEL',value:'Intermediate'}],
  });
  yield {type:'stage', name:'Discovery', detail:'Checking the video provider and loading curated references.'};
  const video = searchVideo(videoProvider, query, signal).catch(() => unavailable(query, 'The video provider could not complete this search.'));
  const coaching = import('../content/barcelona.js');
  yield {type:'resource', event:video.then(props => block('video', props)), query};
  const data = await coaching;
  signal?.throwIfAborted();
  yield {type:'stage', name:'Visual generation', detail:'Drawing the formation and tactical routes.'};
  yield block('pitch', data.diagram);
  yield block('visuals', {status:'ok',provider:'Wikimedia Commons',query:'Camp Nou aerial',label:'From the stands', images:[data.photo]});
  yield {type:'stage', name:'Coach generation', detail:'Loading the lesson and controller drills.'};
  yield block('lesson', data.analysis);
  yield block('controller', data.controls);
  yield block('references', data.sources);
  await video;
  signal?.throwIfAborted();
  yield {type:'stage', name:'Ready', detail:'Your studio is ready.'};
}

export async function searchVideo(provider, query, signal) {
  const props = await provider.search(query, signal);
  return assertBlock({id:'video',component:'VideoPillar',props}).props;
}
