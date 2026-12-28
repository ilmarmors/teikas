// Consecutive source IDs keep corpus selections short enough for static hosting.
// Expand only against known records, never by generating arbitrary numeric ranges.
export function encodeSelection(ids) {
 const sorted=[...new Set(ids)].sort(),parts=[];
 for(let i=0;i<sorted.length;i++){
  const start=sorted[i];let end=start;
  while(i+1<sorted.length&&/^\d+$/.test(end)&&sorted[i+1].length===end.length&&Number(sorted[i+1])===Number(end)+1)end=sorted[++i];
  parts.push(start===end?start:`${start}~${end}`);
 }
 return parts.join(',');
}
export function decodeSelection(value, records) {
 const selected=new Set(),known=new Set(records.map(record=>record.id));
 for(const part of value.split(',').filter(Boolean)){
  const match=part.match(/^(\d+)~(\d+)$/);
  if(match&&match[1].length===match[2].length){
   for(const id of known)if(id.length===match[1].length&&id>=match[1]&&id<=match[2])selected.add(id);
  }else if(known.has(part.trim()))selected.add(part.trim());
 }
 return [...selected];
}

// Servers commonly reject addresses above about 8,000 characters. A long selection therefore goes after the "#",
// which the browser never sends; the limit leaves room for the other parameters. Short selections stay in the query.
const longestInQuery=4000;
/** @param {string} url @param {string|null} value an encoded selection @returns {string} */
export function placeSelection(url, value) {
 if(value===null)return url;
 const [address,fragment='']=url.split('#'),part=`selection=${encodeURIComponent(value)}`;
 if(part.length>longestInQuery)return `${address}#${fragment?fragment+'&':''}${part}`;
 return `${address}${address.includes('?')?'&':'?'}${part}${fragment?'#'+fragment:''}`;
}
/** @param {string} url @param {Iterable<string>} ids @returns {string} */
export const selectionHref=(url, ids)=>placeSelection(url,encodeSelection(ids));
/** @param {{search:string,hash:string}} location @returns {string|null} */
export const readSelection=location=>new URLSearchParams(location.search).get('selection')??new URLSearchParams(location.hash.slice(1)).get('selection');
// The data page keeps its open tab first in the fragment: #network&selection=…
/** @param {string} hash @returns {string} */
export const fragmentView=hash=>hash.slice(1).split('&')[0];
// Changing only the fragment does not load the page again, and the skip link would replace the fragment.
export function watchSelection(changed=()=>{}, win=window) {
 let current=readSelection(win.location);
 win.addEventListener('hashchange',()=>{if(readSelection(win.location)!==current)changed();});
 win.document.querySelector('.skip-link')?.addEventListener('click',event=>{
  const target=win.document.getElementById('saturs');
  if(!target||!new URLSearchParams(win.location.hash.slice(1)).has('selection'))return;
  event.preventDefault();target.tabIndex=-1;target.focus();
 });
 // Removes scope parameters from the address once the visitor has cleared them on the page.
 return (/** @type {string[]} */ ...names)=>{
  const url=new URL(win.location.href);names.forEach(name=>url.searchParams.delete(name));
  if(names.includes('selection'))url.hash=url.hash.slice(1).split('&').filter(part=>!part.startsWith('selection=')).join('&');
  win.history.replaceState(win.history.state,'',url);current=readSelection(win.location);
 };
}

// A missing selection means the full dataset; an explicit empty/invalid one stays empty.
/**
 * @template {{id:string}} T
 * @param {T[]} records
 * @param {string|null|undefined} value
 * @returns {T[]}
 */
export function scopeRecordsToSelection(records, value) {
 if(value===null||value===undefined)return records;
 const ids=new Set(decodeSelection(value,records));
 return records.filter(record=>ids.has(record.id));
}
