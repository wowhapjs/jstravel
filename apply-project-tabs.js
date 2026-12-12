'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const [app,html]=process.argv.slice(2);let s=fs.readFileSync(app,'utf8'),h=fs.readFileSync(html,'utf8');
function once(old,next){assert.equal(s.split(old).length,2,'anchor '+old.slice(0,100));s=s.replace(old,next);}
const familyHelpers=[
"  let familyData=null,familyJob=null,familyError=false;",
"  const familyId='greece-2026-12';",
"  let selectedProject=new URLSearchParams(location.search).get('project')||null;",
"  if(selectedProject==='family-2026-12')selectedProject=familyId;",
"  function projectChoices(){const a=[...(window.TRIP_CATALOG.trips||[])];if(!a.some(t=>t.id===familyId))a.push({id:familyId,country_code:'GR',name:'2026년 12월 가족여행',dates:'2026-12-12 ~ 2026-12-31'});return a.sort((a,b)=>(a.id==='india-2026-10'?-1:b.id==='india-2026-10'?1:0));}",
"  function activeProject(){const a=projectChoices();if(selectedProject&&a.some(t=>t.id===selectedProject))return selectedProject;return D.countryCode==='IN'?'india-2026-10':familyId;}",
"  function isFamily(){return activeProject()===familyId;}",
"  function selectProject(id){if(!id)return;selectedProject=id;state.tripPage='all';const u=new URL(location.href);u.searchParams.set('project',id);u.searchParams.set('area','trip');if(id!==familyId){const t=projectChoices().find(t=>t.id===id);if(t&&(D.countryCode!==t.country_code||D.tripId!==id)){u.searchParams.set('country',t.country_code);u.searchParams.set('trip',id);location.href=u;return;}}history.replaceState(null,'',u);renderHero();renderTabs();renderCurrent();}",
"  const countryNames={RW:'르완다',ET:'에티오피아',EG:'이집트',IT:'이탈리아',GR:'그리스',TR:'튀르키예',IN:'인도'};",
"  function familyTabs(){const codes=familyData?.masterProject?.countryCodes||['RW','ET','EG','IT','GR','TR'];return [...new Set(codes)].filter(code=>code!=='RW').map(code=>['country:'+code,countryNames[code]||code]);}",
"  function loadFamily(force=false){if(familyJob)return familyJob;if(familyData&&!force)return Promise.resolve(familyData);familyError=false;familyJob=(async()=>{try{const j=await window.TravelData.fresh('/api/trip?country=GR&trip='+familyId);if(j?.masterProject?.id!=='family-2026-12'||!Array.isArray(j.masterProject.days))throw Error('Invalid family project');familyData=j;return j;}catch(e){familyError=true;console.warn('Family project',e);return null;}})().finally(()=>{familyJob=null;if(state.area==='trip'&&isFamily()){renderHero();renderTabs();renderCurrent();}});return familyJob;}",
"  function familyDayRows(days){return days.map(d=>'<div class=\"info-row\"><b>'+esc(d.date.slice(5))+'</b><span>'+esc(d.summary)+'<br><small class=\"muted\">'+esc(d.overnight||'')+'</small></span></div>').join('');}",
"  function renderFamilyPage(){const a=$('#app'),p=state.tripPage;if(!familyData){a.innerHTML='<section class=\"panel\"><h2>여행일정</h2>'+(familyError?'<p>여행 프로젝트 연결 실패</p><button class=\"control-btn\" id=\"familyRetry\">다시 시도</button>':'<div class=\"cg-skeleton\"></div>')+'</section>';if(familyError)$('#familyRetry').onclick=()=>{loadFamily(true);renderCurrent()};else loadFamily();return;}",
"    const m=familyData.masterProject;",
"    if(p.startsWith('country:')){const code=p.slice(8);const days=m.days.filter(d=>d.countryCodes.includes(code));const segments=(m.segments||[]).filter(x=>x.countryCode===code);const details=code==='GR'?Object.values(familyData.cities||{}).filter(c=>c._inTrip!==false):[];a.innerHTML='<section class=\"panel\"><div class=\"section-title\"><h2>'+esc(countryNames[code]||code)+'</h2><span class=\"muted\">'+esc(segments.map(x=>x.from.slice(5)+(x.to!==x.from?'~'+x.to.slice(5):'')).join(' · '))+'</span></div><h3>국가별 일정</h3>'+familyDayRows(days)+(!days.length?'<p>등록된 일정 없음</p>':'')+'</section>'+details.map(c=>'<section class=\"panel\"><h3>'+esc(c.name)+' · '+esc(c.date||'')+'</h3>'+(c.timeline||[]).map(t=>'<div class=\"info-row\"><b>'+esc(t.time||'')+'</b><span>'+esc(t.title||'')+(t.cost==null?'':' · '+esc(t.cost)+' EUR')+'<br><small class=\"muted\">'+esc(t.note||'')+'</small></span></div>').join('')+'</section>').join('');return;}",
"    if(p==='booking'){a.innerHTML='<section class=\"panel\"><h2>도시간 이동</h2><p class=\"muted\">총괄 일정 기준 · 미확정 이동은 실제 예약과 구분</p>'+(!m.transfers?.length?'<p>도시간 이동 상세 정보 미등록</p>':'')+(m.transfers||[]).map(t=>'<div class=\"info-row\"><b>'+esc(t.date)+'</b><span>'+esc(t.route)+'<br><small class=\"muted\">'+esc(t.status)+'</small></span></div>').join('')+'</section>';return;}",
"    if(p==='budget'){a.innerHTML='<section class=\"panel\"><h2>여행 예산</h2><p class=\"muted\">통화별 금액 · 첨부 총괄 일정 기준, 환산 합계 아님</p>'+(!m.budgetSummary?.length?'<p>예산 상세 정보 미등록</p>':'')+(m.budgetSummary||[]).map(t=>'<div class=\"info-row\"><b>'+esc(t.label)+'</b><span>'+esc(t.amount)+'</span></div>').join('')+'<p class=\"muted\">전체 예산 시나리오는 아직 연결되지 않았습니다.</p></section>';return;}",
"    a.innerHTML='<section class=\"panel\"><h2>전체 일정</h2><p>'+esc(m.startDate)+' ~ '+esc(m.endDate)+' · '+m.days.length+'일</p>'+familyDayRows(m.days)+'</section>';",
"  }"
].join('\n');
once('  const D = window.TRIP_DATA;','  const D = window.TRIP_DATA;\n'+familyHelpers);
once("const trips=catalog.trips.filter(t=>t.country_code===D.countryCode);","const trips=projectChoices();");
once("t.id===D.tripId?'selected':''","t.id===activeProject()?'selected':''");
const i=s.indexOf('</select></label>'+String.fromCharCode(96)+'+\n'),j=s.indexOf("\n    }else if(state.area==='city'){",i);
assert(i>=0&&j>i);
const nav="      one=[['all','전체일정'],...(isFamily()?familyTabs():[['country:IN','인도']]),['booking','도시간이동'],['budget','예산']].map(([k,v])=>tab(k,v,state.tripPage===k,'data-trip-page')).join('');";
s=s.slice(0,i)+'</select></label>'+String.fromCharCode(96)+';\n'+nav+s.slice(j);
once("$('#tripSelect')?.addEventListener('change',e=>navigateCountry(D.countryCode,e.target.value));","$('#tripSelect')?.addEventListener('change',e=>selectProject(e.target.value));");
once("function switchArea(a){state.area=a;state.search='';","function switchArea(a){state.area=a;state.search='';if(a==='trip'){state.tripPage='all';const id=activeProject();if(id&&!isFamily()){const t=projectChoices().find(x=>x.id===id);if(t&&D.countryCode!==t.country_code){selectProject(id);return;}}}renderHero();");
once("function requiresTrip(){return state.area==='trip'||","function requiresTrip(){return (state.area==='trip'&&!isFamily())||");
once("function renderTripPage(){const a=$('#app'),p=state.tripPage;","function renderTripPage(){if(isFamily()){renderFamilyPage();return;}const a=$('#app'),p=state.tripPage;");
once("function selectTripPage(p){state.area='trip';state.tripPage=p;state.top=p.startsWith('city:')?p.slice(5):'intercity';","function selectTripPage(p){state.area='trip';state.tripPage=p;if(!isFamily())state.top=p.startsWith('city:')?p.slice(5):'intercity';");
once("function renderHero(){","function renderHero(){\n    if(state.area==='trip'&&isFamily()){const m=familyData?.masterProject;const t=projectChoices().find(x=>x.id===familyId);$('#hero').innerHTML='<div class=\"hero v8-hero\"><div class=\"kicker\">TRAVEL PLANNER · v9.6</div><h1>'+esc(t?.name||'2026년 12월 가족여행')+'</h1><div class=\"hero-route\">'+esc(t?.dates||'')+'</div></div>';applyTheme(state.theme,false);return;}");
once("catalogUpdated:()=>{renderTabs();loadCityCatalog()}","catalogUpdated:()=>{renderHero();renderTabs();loadCityCatalog();if(state.area==='trip')renderCurrent()}");
once("$('#refreshContent').onclick=()=>{loadCityCatalog();if(requiresTrip())","$('#refreshContent').onclick=()=>{if(state.area==='trip'&&isFamily()){loadFamily(true);renderCurrent();return;}loadCityCatalog();if(requiresTrip())");
once("if(['trip','city','app','admin','skin'].includes(a))state.area=a;applyTheme","if(['trip','city','app','admin','skin'].includes(a))state.area=a;if(state.area==='trip'&&!isFamily()&&D.countryCode!=='IN'){selectProject(activeProject());return;}applyTheme");
assert(nav.includes("['all','전체일정']")&&nav.includes("['booking','도시간이동']")&&!nav.includes("['rate'")&&!nav.includes("['sources'"));
assert.equal(h.split('app.js?v=20261212-catalog2').length,2);h=h.replace('app.js?v=20261212-catalog2','app.js?v=20261212-project5');
const ctx=vm.createContext({});
const tabsSource=familyHelpers.slice(familyHelpers.indexOf('  const countryNames='),familyHelpers.indexOf('  function loadFamily('));
vm.runInContext('let familyData=null;'+tabsSource+';this.getTabs=familyTabs;this.setData=x=>familyData=x;',ctx);
assert.equal(JSON.stringify(ctx.getTabs().map(x=>x[0])),JSON.stringify(['country:ET','country:EG','country:IT','country:GR','country:TR']));
ctx.setData({masterProject:{countryCodes:['RW','ET','EG','IT','GR','TR','EG','RW']}});
assert.equal(JSON.stringify(ctx.getTabs().map(x=>x[0])),JSON.stringify(['country:ET','country:EG','country:IT','country:GR','country:TR']));
assert(!nav.includes("cityKeys"));
new vm.Script(s);fs.writeFileSync(app,s);fs.writeFileSync(html,h);console.log('PROJECT_UI_SOURCE_OK');
