import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterTags,removeFilterTag} from '../src/lib/filter-tags.ts';
import {readSelection,watchSelection} from '../src/lib/selection.js';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8'),ui=JSON.parse(read('src/i18n/ui.json')),texts=read('src/pages/teksti/index.astro');
const page=href=>{const handlers={},win={location:new URL(href,'https://example.org'),addEventListener:(type,fn)=>handlers[type]=fn,document:{querySelector:()=>null},
 history:{state:{kept:1},replaceState:(state,_,url)=>{assert.deepEqual(state,{kept:1});win.location=new URL(url);}}};return {win,go:next=>{win.location=new URL(next,win.location);handlers.hashchange();}};};

test('removing the last tag of a filter removes the filter, and earlier tags only narrow it',()=>{
 const explicit=new Set(['collector','place']),values=new Set(['A','B']);
 removeFilterTag(explicit,values,'collector','A');assert.deepEqual([...values],['B']);assert.ok(explicit.has('collector'));
 removeFilterTag(explicit,values,'collector','B');assert.equal(explicit.has('collector'),false);assert.ok(explicit.has('place'));
});
test('a filter with hundreds of values has one tag, and removing it removes the filter',()=>{
 const all=Array.from({length:824},(_,i)=>`Person ${i}`),values=new Set(all.slice(1)),explicit=new Set(['collector']);
 assert.deepEqual(filterTags(values),['']);assert.deepEqual(filterTags(new Set(all.slice(0,10))),all.slice(0,10));
 removeFilterTag(explicit,values,'collector','');assert.equal(values.size,0);assert.equal(explicit.size,0);
});
test('clearing a scope removes only its own parameters, wherever the selection is',()=>{
 for(const [from,names,to] of [
  ['/teikas/teksti/?theme=Velns&selection=130101001',['selection'],'/teikas/teksti/?theme=Velns'],
  ['/teikas/teksti/?theme=Velns#selection=130101001',['selection'],'/teikas/teksti/?theme=Velns'],
  ['/teikas/dati/?section=130101#network&selection=1',['section','selection'],'/teikas/dati/#network'],
  ['/teikas/karte/?section=130101#selection=1',['section'],'/teikas/karte/#selection=1'],
 ]){const p=page(from);watchSelection(()=>{},p.win)(...names);assert.equal(p.win.location.href,'https://example.org'+to);}
});
test('a cleared selection does not reload the page when the # changes later',()=>{
 const p=page('/teikas/teksti/#selection=1');let changes=0;const drop=watchSelection(()=>changes++,p.win);
 drop('selection');assert.equal(readSelection(p.win.location),null);p.go('#saturs');assert.equal(changes,0);p.go('#selection=2');assert.equal(changes,1);
});
test('the text browser uses the shared rules for selections, tags and unknown places',()=>{
 assert.match(texts,/selectionValue===null\?null:new Set\(scopeRecordsToSelection\(data,selectionValue\)/);
 assert.match(texts,/entries\.push\(\['selection',/);assert.match(texts,/sharedSelection=null;dropScope\('section','selection'\)/);
 assert.match(texts,/filterTags\(selections\[type\]\)\.forEach/);assert.match(texts,/removeFilterTag\(explicitSelections,/);
 assert.match(texts,/if\(type==='place'\)includeUnknownPlace\.checked=selectAll/);
});
test('a search or filter on the persons page drops the single person, and each scope has a tag',()=>{
 const source=read('src/persons/browser.ts');
 assert.match(source,/function changed\(\)\{focusId='';page=1;render\(\);\}/);
 assert.match(source,/focusId\?\[\['person',/);assert.match(source,/selectionOnly\?\[\['selection',/);
 assert.match(read('build/personas/index.html'),/data-person-scope[^>]* hidden/);
});
test('the new tags have texts in every language',()=>{
 for(const key of ['browser.selectionTag','browser.countTag','persons.selectionTag'])for(const lang of ['lv','de','en'])assert.ok(ui[key]?.[lang]?.includes('{count}'),`${key} ${lang}`);
});
