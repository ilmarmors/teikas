import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {flattenTypes,selectionLink,UNKNOWN} from '../src/network/statistics.js';
import {selectionLink as overviewLink} from '../src/ml-index/statistics.js';
import {decodeSelection,readSelection} from '../src/lib/selection.js';
import {buildRelationships,buildFreeNetwork,relationshipSelection,nodeConnectionSizes,nodeId} from '../src/network/network-data.js';
const html=readFileSync(new URL('../build/dati/index.html',import.meta.url),'utf8');
const payload=JSON.parse(html.match(/<script[^>]*id="ml-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
const rows=flattenTypes(payload.types);
const legends=JSON.parse(readFileSync(new URL('../teikas_json/legends.json',import.meta.url),'utf8'));
test('adapter represents each Teikas record once, retaining exact person/place identities and German text',()=>{
 assert.equal(rows.length,legends.length);assert.equal(new Set(rows.map(r=>r.id)).size,legends.length);
 const byId=new Map(legends.map(r=>[r.id,r]));
 for(const row of rows){const original=byId.get(row.id);assert.equal(row.county,original.placeId||'');if(row.collector)assert.equal(row.collector,original.collectorId);if(row.narrator)assert.equal(row.narrator,original.narratorId);assert.equal(row.titleDe,original.title.de||'');assert.equal(row.topic,original.volume);assert.equal(row.typeLv,original.chapter.lv||'Nav norādīts');}
});
test('all categories and exact edge selections survive the port',()=>{
 for(const [left,right] of [['county','typeId'],['collector','narrator'],['place','topic']]){
  const graph=buildRelationships(rows,left,right,10000),lookup=new Map(graph.nodes.map(n=>[n.id,n]));
  assert.equal(graph.represented,legends.length);assert.equal(graph.edges.reduce((sum,e)=>sum+e.recordIds.length,0),legends.length);
  for(const e of graph.edges){const a=lookup.get(e.source),b=lookup.get(e.target);assert.deepEqual(relationshipSelection(rows,{kind:'edge',left,right,leftValue:a.value,rightValue:b.value}).map(r=>r.id),e.recordIds);}
 }
 const graph=buildFreeNetwork(rows);assert.equal(graph.represented,legends.length);assert.equal(graph.edges.reduce((sum,e)=>sum+e.recordIds.length,0),legends.length*6);
 assert.ok(buildRelationships(rows,'collector','narrator',10000).nodes.some(n=>n.value===UNKNOWN));
});
test('node limit, source categories and explorer URLs preserve exact selection',()=>{
 const graph=buildRelationships(rows,'collector','typeId',12);assert.ok(graph.nodes.length<=24);assert.ok(graph.represented<rows.length);assert.equal(graph.represented,new Set(graph.edges.flatMap(e=>e.recordIds)).size);
 const graphAll=buildFreeNetwork(rows,['county','collector','narrator','typeId','topic','place']);assert.equal(graphAll.edges.reduce((sum,e)=>sum+e.recordIds.length,0),legends.length*15);
 const selection=rows.filter(r=>r.county==='place-0001');assert.equal(new URL(selectionLink('/teikas/',selection),'http://localhost').pathname,'/teikas/teksti/');assert.deepEqual(decodeSelection(readSelection(new URL(selectionLink('/teikas/',selection),'http://localhost')),rows),selection.map(r=>r.id));
});

test('text links from the network use the compact selection codec',()=>{
 for(const selection of [rows,rows.filter(r=>r.topic==='13'),rows.filter(r=>r.collector===rows.find(r=>r.collector).collector)]){
  const link=selectionLink('/teikas/',selection);
  assert.equal(link,overviewLink('/teikas/',selection));
  assert.deepEqual(decodeSelection(readSelection(new URL(link,'http://localhost')),rows).sort(),selection.map(r=>r.id).sort());
 }
 assert.ok(selectionLink('/teikas/',rows).length<8000);
});
test('every page script builds selection links with the shared helper',()=>{
 for(const file of ['src/network/statistics.js','src/ml-index/statistics.js','src/pages/teksti/index.astro','src/scripts/legend-exploration.ts','src/map/main.ts']){
  const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.deepEqual(source.match(/selection=\$\{|\bselection['"]?\s*[:,][^;}]{0,80}(?:\.join\(|encodeSelection)/g),null,file);
 }
});

test('single-category sizes use distinct connections to hidden metadata, not visible degree or duplicate records',()=>{
 const sample=[
  {id:'1',collector:'A',county:'X',narrator:'N',typeId:'T',topic:'V',place:'S'},
  {id:'2',collector:'A',county:'Y',narrator:'N',typeId:'T',topic:'V',place:'S'},
  {id:'3',collector:'B',county:'X',narrator:'N',typeId:'T',topic:'V',place:'S'},
 ];
 const visible=buildFreeNetwork(sample,['collector']);assert.equal(visible.edges.length,0);
 const sizes=nodeConnectionSizes(sample),a=sizes.get(nodeId('collector','A')),b=sizes.get(nodeId('collector','B'));
 assert.equal(a.connectionCount,6);assert.equal(b.connectionCount,5);assert.ok(a.connectionShare>b.connectionShare);
 const repeated=nodeConnectionSizes([...sample,{...sample[0],id:'4'}]);assert.deepEqual(repeated.get(nodeId('collector','A')),a);
});
test('missing metadata does not set the scale of node sizes',()=>{
 const sizes=nodeConnectionSizes(rows);
 for(const field of ['collector','narrator','place']){
  const shares=[...sizes].filter(([id])=>JSON.parse(id)[0]===field);
  assert.equal(sizes.get(nodeId(field,UNKNOWN)).connectionShare,0,field);
  assert.equal(Math.max(...shares.map(([,size])=>size.connectionShare)),1,field);
 }
});
test('every copy-link button of the network and the overview has a handler',()=>{
 for(const view of ['network','ml-index']){
  const source=['network.ts','dashboard.ts'].map(file=>readFileSync(new URL(`../src/${view}/${file}`,import.meta.url),'utf8')).join('');
  for(const [,name] of source.matchAll(/<button[^>]*? (data-(?:copy|share)-stats)/g))assert.ok(source.includes(`hasAttribute('${name}')`),`${view}: ${name}`);
 }
});
