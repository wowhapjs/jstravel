// Compact city catalog, explicit retry state and last-known city names.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [appPath,bootPath,htmlPath]=process.argv.slice(2);
let s=fs.readFileSync(appPath,'utf8'), b=fs.readFileSync(bootPath,'utf8'), h=fs.readFileSync(htmlPath,'utf8');
function replace(src,old,next){assert.equal(src.split(old).length,2,'Expected one anchor: '+old.slice(0,90));return src.replace(old,next);}
s=replace(s,'  let catalogRows = [];','  let catalogRows = [], cityCatalogState = "idle";');
s=replace(s,'[row.metadata?.tab_order, row.metadata?.sort_order]','[row.metadata?.tab_order, row.metadata?.sort_order, row.metadata?.travelOrder]');
s=replace(s,"new URLSearchParams({country:D.countryCode,...(D.tripId?{trip:D.tripId}:{})});}","new URLSearchParams({country:D.countryCode,...(D.tripId?{trip:D.tripId}:{}),compact:'1'});}");
const oldLoad="function loadCityCatalog(){if(catalogJob)return catalogJob;const td=window.TravelData;catalogJob=(async()=>{const old=await td.local(catalogPath());if(old?.data)applyCatalog(old.data);try{applyCatalog(await td.fresh(catalogPath()))}catch{}finally{catalogJob=null}})();return catalogJob;}";
const helpers=[
"function compactCatalog(j){",
"  if(j?.country_code!==D.countryCode||!Array.isArray(j.cities))throw Error('Invalid city catalog');",
"  const keys=['name','english','localName','center','date','tab_order','sort_order','travelOrder'];",
"  return {country_code:j.country_code,cities:j.cities.filter(r=>r?.slug&&r.metadata?.name).map(r=>({slug:r.slug,in_trip:!!r.in_trip,metadata:Object.fromEntries(keys.filter(k=>Object.hasOwn(r.metadata,k)).map(k=>[k,r.metadata[k]])),visit:r.visit?.date==null?{}:{date:r.visit.date}}))};",
"}",
"function catalogCacheKey(){return 'travelV96:cityTabs:'+D.countryCode+':'+(D.tripId||'all');}",
"function renderCatalogStatus(){",
"  const host=$('#topTabs');if(!host||state.area!=='city')return;",
"  host.querySelector('[data-city-catalog-status]')?.remove();",
"  if(cityCatalogState==='idle'||(cityCatalogState==='ready'&&cityKeys.length))return;",
"  const el=document.createElement('span');el.dataset.cityCatalogStatus='1';el.className='muted';el.setAttribute('role','status');",
"  if(cityCatalogState==='loading')el.textContent=cityKeys.length?' · 도시 목록 갱신 중':' · 도시 목록 불러오는 중…';",
"  else if(cityCatalogState==='ready')el.textContent=' · 등록된 도시 없음';",
"  else {el.textContent=cityKeys.length?' · 저장된 도시 목록 · 갱신 실패 ':' · 도시 목록 연결 실패 ';const button=document.createElement('button');button.type='button';button.className='control-btn';button.textContent='다시 시도';button.onclick=()=>loadCityCatalog();el.append(button);}",
"  host.append(el);",
"}",
"function loadCityCatalog(){",
"  if(catalogJob)return catalogJob;const td=window.TravelData;cityCatalogState='loading';renderCatalogStatus();",
"  catalogJob=(async()=>{",
"    try{const saved=readJSON(catalogCacheKey(),null);if(!catalogRows.length&&saved?.data&&Date.now()-saved.at<7*86400000)applyCatalog(compactCatalog(saved.data));}catch(e){console.warn('City tab cache invalid',e);}",
"    for(let attempt=0;attempt<3;attempt++){",
"      try{const j=compactCatalog(await td.fresh(catalogPath()));applyCatalog(j);safeStorageSet(catalogCacheKey(),JSON.stringify({at:Date.now(),data:j}));cityCatalogState='ready';renderCatalogStatus();return true;}",
"      catch(e){console.warn('City catalog attempt '+(attempt+1),e);if(attempt<2)await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));}",
"    }",
"    cityCatalogState='error';renderCatalogStatus();return false;",
"  })().finally(()=>{catalogJob=null});return catalogJob;",
"}"
].join('\n  ');
s=replace(s,oldLoad,helpers);
s=replace(s,"$('#topTabs').hidden=!one;","$('#topTabs').hidden=!one;renderCatalogStatus();");
s=replace(s,"renderHero();renderTabs();renderCurrent();updateBasketFab();renderBasket();","renderHero();renderTabs();window.TravelApp={catalogUpdated:()=>{renderTabs();loadCityCatalog()}};loadCityCatalog();renderCurrent();updateBasketFab();renderBasket();");
s=replace(s,"$('#refreshContent').onclick=()=>{if(requiresTrip())","$('#refreshContent').onclick=()=>{loadCityCatalog();if(requiresTrip())");
s=replace(s,"};window.TravelApp={catalogUpdated:()=>{renderTabs();loadCityCatalog()}};loadCityCatalog();const fx=","};const fx=");
b=replace(b,"path.startsWith('/api/image-search?')?19000:25000","path.startsWith('/api/image-search?')?19000:/^\\/api\\/(city-catalog|city-items|city-guide|city-transport|trip|catalog)(?:[/?]|$)/.test(path)?120000:25000");
h=replace(h,'src="app.js?v=9.6"','src="app.js?v=20261212-catalog2"');
h=replace(h,'src="boot.js?v=9.6"','src="boot.js?v=20261212-catalog2"');
// Regression tests on real patched helper functions, not duplicated logic.
const vm=require('node:vm');
const orderCode=s.slice(s.indexOf('  function catalogOrderedKeys('),s.indexOf('  function refreshCityKeys('));
const compactCode=s.slice(s.indexOf('function compactCatalog('),s.indexOf('function catalogCacheKey('));
const ctx=vm.createContext({D:{countryCode:'GR'}});
vm.runInContext(orderCode+'\n'+compactCode+'\nthis.order=catalogOrderedKeys;this.compact=compactCatalog;',ctx);
const rows=[{slug:'athens',metadata:{name:'Athens',travelOrder:1,images:['large'],center:[1,2]}},{slug:'rhodes',metadata:{name:'Rhodes',travelOrder:3}},{slug:'santorini',metadata:{name:'Santorini',travelOrder:2},visit:{date:'12/22',journey:['large']}}];
const j=ctx.compact({country_code:'GR',cities:rows});
assert.equal(j.cities.length,3);assert.equal(j.cities[0].metadata.images,undefined);assert.equal(j.cities[2].visit.journey,undefined);
assert.deepEqual(Array.from(ctx.order(j.cities,{athens:{},rhodes:{},santorini:{}})),['athens','santorini','rhodes']);
assert.throws(()=>ctx.compact({country_code:'XX',cities:[]}));
fs.writeFileSync(appPath,s);fs.writeFileSync(bootPath,b);fs.writeFileSync(htmlPath,h);console.log('COMPACT_CATALOG_TEST_OK');
