// Build-time patch: city tabs follow the current catalog, not object insertion order.
'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const path=process.argv[2]; if(!path) throw Error('app.js path required');
let s=fs.readFileSync(path,'utf8');
function replaceOnce(before,after){assert.equal(s.split(before).length,2,'Expected exactly one anchor: '+before.slice(0,90));s=s.replace(before,after);}
const helper=`  let catalogRows = [];
  function catalogOrderedKeys(rows, cities) {
    const rank = row => {
      for (const value of [row.metadata?.tab_order, row.metadata?.sort_order]) {
        if ((typeof value === 'number' || (typeof value === 'string' && /^\\d+$/.test(value.trim()))) && Number.isSafeInteger(Number(value)) && Number(value) >= 0) return Number(value);
      }
      return Infinity;
    };
    const indexed = rows.map((row, index) => ({row,index})).filter(({row}) => row.slug && Object.hasOwn(cities,row.slug));
    indexed.sort((a,b) => {
      if (!!a.row.in_trip !== !!b.row.in_trip) return a.row.in_trip ? -1 : 1;
      if (a.row.in_trip) return a.index-b.index;
      const ar=rank(a.row), br=rank(b.row);
      return ar===br ? a.index-b.index : ar<br ? -1 : 1;
    });
    const keys = [...new Set(indexed.map(({row})=>row.slug))];
    return [...keys,...Object.keys(cities).filter(k=>!keys.includes(k))];
  }
  function refreshCityKeys(){cityKeys.splice(0,cityKeys.length,...catalogOrderedKeys(catalogRows,D.cities));}
`;
replaceOnce('  const cityKeys = Object.keys(D.cities);','  const cityKeys = Object.keys(D.cities);\n'+helper);
replaceOnce('cityKeys.splice(0,cityKeys.length,...Object.keys(D.cities));for(const [k,v] of Object.entries(D.cities))','if(catalogRows.length)mergeCatalogRows(catalogRows);refreshCityKeys();for(const [k,v] of Object.entries(D.cities))');
replaceOnce('function applyCatalog(j){if(!Array.isArray(j?.cities)||j.country_code!==D.countryCode)return;for(const row of j.cities){','function mergeCatalogRows(rows){for(const row of rows){');
replaceOnce('labels[row.slug]=row.metadata.name;}cityKeys.splice(0,cityKeys.length,...Object.keys(D.cities));renderTabs();','labels[row.slug]=row.metadata.name;}}\n  function applyCatalog(j){if(!Array.isArray(j?.cities)||j.country_code!==D.countryCode)return;catalogRows=j.cities.filter(row=>row?.slug&&row.metadata?.name);mergeCatalogRows(catalogRows);refreshCityKeys();renderTabs();');
const vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(helper+'\nthis.order=catalogOrderedKeys;',ctx);
const row=(slug,tab_order,in_trip=false,extra={})=>({slug,in_trip,metadata:{tab_order,...extra}});
const cities={a:{},b:{},c:{},d:{},e:{}};
const result=(rows)=>Array.from(ctx.order(rows,cities));
assert.deepEqual(result([row('a',30),row('b',10),row('c',20),row('d',null)]),['b','c','a','d','e']);
assert.deepEqual(result([row('a',1,true),row('b',0,true),row('c',2),row('d',1)]),['a','b','d','c','e']);
assert.deepEqual(result([row('a',null,false,{sort_order:20}),row('b','10'),row('c','bad'),row('d',null)]),['b','a','c','d','e']);
assert.deepEqual(result([row('a',20),row('b',10)]),['b','a','c','d','e']);
assert.deepEqual(result([]),Object.keys(cities));
fs.writeFileSync(path,s);console.log('CITY_TAB_ORDER_TEST_OK');
