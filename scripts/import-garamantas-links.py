"""Import reviewed cross-links without modifying the workbook-generated corpus."""
import json,re
from pathlib import Path

project=Path(__file__).resolve().parents[1]
review=project.parents[1]/'outputs/personu-sasaiste-2026-11-06'
data=json.loads((review/'workbook-data.json').read_text())
decisions=json.loads((project/'src/data/garamantas-review.json').read_text())
accepted={(r['personId'],r['garamantasId']) for r in decisions['accepted']}
rejected={(r['personId'],r['garamantasId']) for r in decisions['rejected']}
assert accepted.isdisjoint(rejected)
people={p['id']:p for role in ['collectors','narrators'] for p in json.loads((project/f'teikas_json/{role}.json').read_text())}
person_links={}
for r in data['rows']:
 if not r[3]:continue
 if (r[4],r[3]) not in accepted or (r[4],r[3]) in rejected:continue
 assert r[20] and r[21] and r[23], 'A shared feature and its source are required'
 is_match=r[7].startswith('Vārda formas sader') and not r[6].startswith('Nedrošs:')
 place=r[21].split(';')[0]
 if 'Pseidonīms' in r[20]:
  alias=r[21].split(' | ')[-1].split(';')[0]
  evidence={'lv':f'Kopīgais pseidonīms: {alias}.','de':f'Gemeinsames Pseudonym: {alias}.','en':f'Shared pseudonym: {alias}.'}
 elif r[20]=='Vieta un dokumenta konteksts':
  evidence={'lv':'Plāņu pagasts / Veckanaži; Kārļa Jansona vēstule Šmitam.','de':'Plāņu pagasts / Veckanaži; Brief von Kārlis Jansons an Šmits.','en':'Plāņu pagasts / Veckanaži; a letter from Kārlis Jansons to Šmits.'}
 else:
  evidence={'lv':f'Kopīgā vietas norāde: {place}.','de':f'Gemeinsame Ortsangabe: {place}.','en':f'Shared place reference: {place}.'}
 person_links.setdefault(r[4],[]).append({'id':r[3],'name':r[1],'url':r[2],'kind':'match' if is_match else 'possible','birth':r[10],'evidence':evidence,'evidenceSource':r[23]})
manuscripts={}
manuscript_source=review/'smiltene/manuskriptu-saites-papildinatas.json'
if not manuscript_source.exists():manuscript_source=review/'smiltene/manuskriptu-saites.json'
for r in json.loads(manuscript_source.read_text())['rows']:
 role='continuation' if len(r)>17 and 'turpinājums' in r[17].lower() else 'start'
 manuscripts.setdefault(r[0],[]).append({'url':'https://garamantas.lv/lv/file/'+r[4],'fileId':r[4],'imageUrl':r[5],'reference':r[1],'role':role})
assert {(pid,r['id']) for pid,ls in person_links.items() for r in ls}==accepted
assert len(manuscripts)==len({r[0] for r in json.loads(manuscript_source.read_text())['rows']})
assert all(pid in people for pid in person_links)
out={'reviewedAt':decisions['reviewedAt'],'persons':person_links,'manuscripts':manuscripts}
(project/'src/data/garamantas-links.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('Imported',sum(map(len,person_links.values())),'person links and',len(manuscripts),'manuscript links')
