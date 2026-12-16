import assert from 'node:assert/strict';
import test from 'node:test';
import { EXAMPLE, assertBlock, generate, layout } from '../uix-maker/engine/academy.js';
import { validateBlock, validateLayout } from '../uix-maker/engine/schema.js';
import { createVideoProvider, unavailable } from '../uix-maker/adapters/video.js';
import { diagram } from '../uix-maker/content/barcelona.js';

async function* read(request = EXAMPLE, options) { yield* generate(request, options); }

test('Barcelona opens as sports strategy and emits a valid block for every slot', async () => {
  const events = [];
  for await (const event of read()) events.push(event.type === 'resource' ? await event.event : event);
  const setup = events.find(event => event.type === 'layout');
  assert.equal(setup.game, 'EA Sports FC');
  assert.equal(setup.intent.type, 'strategy');
  assert.equal(setup.intent.topic, 'Barcelona attacking tactics');
  assert.equal(setup.query, 'EA Sports FC 25 Barcelona attacking tactics');
  assert.equal(setup.layout.template, 'sports-broadcast');
  assert.deepEqual(validateLayout(setup.layout), []);
  assert.deepEqual(events.filter(e => e.type === 'stage').map(e => e.name), ['Understanding','Discovery','Visual generation','Coach generation','Ready']);
  const blocks = events.filter(e => e.type === 'block').map(e => e.block);
  assert.deepEqual(blocks.map(b => b.id).sort(), layout.slots.map(s => s.id).sort());
  for (const block of blocks) assert.deepEqual(validateBlock(block), []);
  const video = blocks.find(b => b.id === 'video');
  assert.equal(video.props.status, 'unavailable');
  assert.deepEqual(video.props.videos, []);
});

test('local lessons are emitted while a video result is still pending', async () => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  const iterator = read(EXAMPLE, {videoProvider:{search:() => held}});
  const blocks=[];
  let resource;
  while(!blocks.includes('references')) {
    const {value:event,done} = await iterator.next();
    assert.equal(done,false);
    if(event.type==='block') blocks.push(event.block.id);
    if(event.type==='resource') resource=event;
  }
  assert.ok(blocks.includes('pitch') && blocks.includes('lesson') && blocks.includes('controller'));
  release(unavailable(resource.query));
  assert.equal((await resource.event).block.props.status,'unavailable');
  assert.equal((await iterator.next()).value.name,'Ready');
});

test('focused questions initialize the corresponding drill and unsupported games are rejected', async () => {
  const events=[];
  for await (const event of read('How do I jockey in EA Sports FC?')) events.push(event);
  const setup=events.find(event=>event.type==='layout');
  assert.equal(setup.intent.type,'control-training');
  assert.equal(setup.drill,2);
  assert.equal(setup.destination,'controller');
  const phases = [];
  for (const question of ['How do I press in FC 25?', 'How do I beat the press in FC 25?']) {
    for await (const event of read(question)) if (event.type === 'layout') phases.push(event.phase);
  }
  assert.deepEqual(phases, [2,0]);
  await assert.rejects(async()=>{for await(const _ of read('Guide for Minecraft')){}},/other academies/);
});

test('schema rejects arbitrary components, unsafe links, missing pillars and orphaned player references', () => {
  for (const component of ['Script','constructor','__proto__']) assert.throws(()=>assertBlock({id:'pitch',component,props:{}}));
  assert.throws(()=>assertBlock({id:'pitch',component:'Hero',props:{kicker:'x',title:'x',subtitle:'x',meta:[]}}),/slot/);
  assert.ok(validateLayout({...layout, slots:layout.slots.filter(s=>s.pillar!=='A')}).length);
  assert.ok(validateBlock({id:'references',component:'Sources',props:{status:'ok',items:[{title:'unsafe',source:'bad',url:'javascript:void(0)'}]}}).length);
  const bad=structuredClone(diagram);
  bad.patterns[0].passes[0].from='missing';
  assert.throws(()=>assertBlock({id:'pitch',component:'Diagram',props:bad}),/invalid player reference/);
});

test('video gateway uses a same-origin path and rejects malformed provider data', async () => {
  assert.throws(()=>createVideoProvider({endpoint:'https://example.com/api'}));
  const provider=createVideoProvider({endpoint:'/api/video',fetcher:async(url, options)=>{
    assert.equal(new URL(url,'https://example.org').searchParams.get('q'),'Barcelona & FC 25');
    assert.equal(options.redirect,'error');
    return {ok:true,json:async()=>({videos:[{id:'not-a-video'}]})};
  }});
  const result=await provider.search('Barcelona & FC 25');
  assert.equal(result.status,'unavailable');
  assert.deepEqual(result.videos,[]);
});
