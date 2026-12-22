/* Mein Deutsch · single-page app (vanilla JS). Routes use plain hashes: #learn-03, #practice-wb-07, #read-arzt … */
(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const app=$('#app');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- storage (best effort) ---------- */
const KEY='mein-deutsch-v1';
let ST={done:{},known:{},queue:[],cat:'All',qs:{},notes:{},texts:{}};
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s)ST=Object.assign(ST,s);}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(ST));}catch(e){} if(window.cloudSave)window.cloudSave({done:ST.done,known:ST.known,qs:ST.qs,notes:ST.notes,texts:ST.texts});};
window.MD={get:()=>ST,merge:(d)=>{if(!d)return;ST.done=Object.assign({},d.done||{},ST.done);ST.known=Object.assign({},d.known||{},ST.known);const q=Object.assign({},d.qs||{});Object.entries(ST.qs||{}).forEach(([k,v])=>{if(!q[k]||(v.t||0)>=(q[k].t||0))q[k]=v;});ST.qs=q;const nn=Object.assign({},d.notes||{});Object.entries(ST.notes||{}).forEach(([k,v])=>{if(!nn[k]||(v.u||0)>=(nn[k].u||0))nn[k]=v;});ST.notes=nn;const tt=Object.assign({},d.texts||{});Object.entries(ST.texts||{}).forEach(([k,v])=>{if(!tt[k]||(v.u||0)>=(tt[k].u||0))tt[k]=v;});ST.texts=tt;try{localStorage.setItem(KEY,JSON.stringify(ST));}catch(e){}},rerender:()=>route()};

/* ---------- speech ---------- */
const synth=window.speechSynthesis||null;
let voices=[],voice=null,rate=0.85,queue=[];
function loadVoices(){
  try{voices=(synth?synth.getVoices():[]).filter(v=>/^de([-_]|$)/i.test(v.lang));}catch(e){voices=[];}
  voice=voices.find(v=>/google/i.test(v.name))||voices.find(v=>/de[-_]DE/i.test(v.lang))||voices[0]||null;
}
if(synth){loadVoices();synth.onvoiceschanged=loadVoices;}
function clearSpeaking(){$$('.speaking').forEach(x=>x.classList.remove('speaking'));}
let au=null;
const TTS=(t,l)=>'https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl='+(l||'de')+'&q='+encodeURIComponent(t);
let forceWeb=false;try{forceWeb=localStorage.getItem('md-webtts')==='1';}catch(e){}
const useWeb=()=>forceWeb||!synth||!voices.length;
let refMeta=null,refT=0;function noRef(on){clearTimeout(refT);if(on){if(!refMeta){refMeta=document.createElement('meta');refMeta.name='referrer';refMeta.content='no-referrer';document.head.appendChild(refMeta);}refT=setTimeout(()=>noRef(false),6000);}else if(refMeta){refT=setTimeout(()=>{if(refMeta){refMeta.remove();refMeta=null;}},300);}}
function chunks(t){const out=[];let s=t;while(s.length>180){let i=s.lastIndexOf(' ',180);if(i<60)i=180;out.push(s.slice(0,i));s=s.slice(i).trim();}if(s)out.push(s);return out;}
function playWeb(t,l,done){const parts=chunks(t);const go=()=>{if(!parts.length){done&&done();return;}noRef(true);const a=new Audio(TTS(parts.shift(),l));au=a;a.addEventListener('loadeddata',()=>noRef(false),{once:true});a.playbackRate=Math.max(.5,Math.min(1.2,rate/0.85));a.onended=go;a.onerror=()=>{done&&done(true);};const p=a.play();if(p&&p.catch)p.catch(()=>{done&&done(true);});};go();}
function stop(){queue=[];try{synth&&synth.cancel();}catch(e){}if(au){try{au.pause();}catch(e){}au=null;}clearSpeaking();}
function toastV(m){let d=document.getElementById('vtoast');if(!d){d=document.createElement('div');d.id='vtoast';document.body.appendChild(d);}d.textContent=m;d.className='show';clearTimeout(d._t);d._t=setTimeout(()=>d.className='',3500);}
/* split lists like "a · e · i · o · u" or "ei · ie" into separate, clearly spoken parts */
const SOUNDMAP={'ei':'Ei','ie':'ih','eu':'oi','äu':'oi','au':'au','ß':'Eszett','sch':'sch','ss':'ss'};
const isFrag=x=>{const k=x.replace(/^-|-$/g,'');return /^[A-Za-zÄÖÜäöüß]{1,3}$/.test(k)&&(k.length<3||SOUNDMAP[k.toLowerCase()]||!/[aeiouäöüy]/i.test(k));};
function speakParts(t){
  t=String(t).trim();if(!t)return [];
  let parts=t.split(/\s*[·•;|]\s*|\s+[–—-]\s+|\s*\/\s*/).map(x=>x.trim()).filter(Boolean);
  // commas only split short word lists ("drei, Freitag, Ei"), never real sentences
  parts=parts.flatMap(p=>{const c=p.split(/\s*,\s*/);return c.length>1&&c.every(x=>x.split(/\s+/).length<=2&&!/[.!?]$/.test(x))?c:[p];});
  // "a e i o u" / "A O U" → tokens
  parts=parts.flatMap(p=>{const w=p.split(/\s+/);return w.length>1&&w.every(isFrag)?w:[p];});
  const letters=parts.length>1?parts.every(isFrag):(parts.length===1&&/^[A-Za-zÄÖÜäöüß]$/.test(parts[0]));
  return parts.map(p=>{
    if(!letters&&!(parts.length===1&&isFrag(p)&&p.length===1))return {t:p};
    const k=p.replace(/-/g,'').toLowerCase();
    if(SOUNDMAP[k])return {t:SOUNDMAP[k]+'.',gap:550};
    if(k.length===1)return {t:k.toUpperCase()+'.',gap:550};
    return {t:p.replace(/-/g,'')+'.',gap:550};
  });
}
function sayList(items){stop();queue=items.flatMap(([t,el])=>speakParts(t).map(p=>[p.t,el,p.gap]));next();}
function next(){
  clearSpeaking();
  if(!queue.length)return;
  const [t,el,gap]=queue.shift();
  if(useWeb()){if(el)el.classList.add('speaking');playWeb(t,'de',err=>{if(err&&!window._ttsWarned){window._ttsWarned=1;toastV('Could not play audio — check your internet connection.');}setTimeout(next,err?80:(gap?gap-250:120));});return;}
  const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';if(voice)u.voice=voice;u.rate=rate;
  if(el)el.classList.add('speaking');
  let started=false;
  const fail=()=>{if(started)return;started=true;forceWeb=true;try{localStorage.setItem('md-webtts','1');}catch(e){}try{synth.cancel();}catch(e){}queue.unshift([t,el,gap]);next();};
  u.onstart=()=>{started=true;};
  u.onend=()=>{if(!started)return fail();setTimeout(next,gap||300);};u.onerror=()=>{if(!started)return fail();setTimeout(next,80);};
  const wd=setTimeout(()=>{if(!started)fail();},2500);u.addEventListener('start',()=>clearTimeout(wd));
  try{synth.speak(u);}catch(e){fail();}
}
const say=(t,el)=>sayList([[cleanSay(t),el]]);
function cleanSay(t){return String(t).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,' ').replace(/\s+/g,' ').replace(/[✗✓→←↑•▸▾]/g,' ').replace(/\(([^)]*)\)/g,'').trim();}
$$('#speed button').forEach(b=>b.onclick=()=>{rate=+b.dataset.r;$$('#speed button').forEach(x=>x.classList.toggle('on',x===b));});
$('#stopBtn').onclick=stop;
/* select any text → speak or add a note */
const sayBtn=$('#selbar');
let selSnap=null,lastRange=null,selTime=0;
document.addEventListener('selectionchange',()=>{
  const sel=document.getSelection();const t=sel?sel.toString().trim():'';
  if(!t||t.length>600||!sel.rangeCount||(sel.anchorNode&&sel.anchorNode.parentElement&&sel.anchorNode.parentElement.closest('.nmodal,.npop,#selbar'))){sayBtn.hidden=true;return;}
  try{lastRange=sel.getRangeAt(0).cloneRange();selTime=Date.now();const r=sel.getRangeAt(0).getBoundingClientRect();selSnap={text:t};sayBtn.style.left=Math.max(8,Math.min(r.left+window.scrollX,window.scrollX+document.documentElement.clientWidth-340))+'px';sayBtn.style.top=(r.bottom+window.scrollY+8)+'px';sayBtn.style.position='absolute';sayBtn.hidden=false;}catch(e){}
});
sayBtn.addEventListener('mousedown',e=>e.preventDefault());
$('#sayBtn').onclick=()=>{const t=document.getSelection().toString()||(selSnap&&selSnap.text);if(t)say(t);};
/* 🌐 translate: Google-dictionary style bubble (Google Translate data, Chrome translator as fallback) */
let trP=null;
const gtUrl=t=>'https://translate.google.com/?sl=de&tl=en&op=translate&text='+encodeURIComponent(t);
function sayEN(t){if(!synth||!synth.getVoices().some(v=>/^en/i.test(v.lang))){stop();playWeb(t,'en');return;}try{synth.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-US';const v=synth.getVoices().find(v=>/^en[-_]US/i.test(v.lang)&&/google/i.test(v.name))||synth.getVoices().find(v=>/^en/i.test(v.lang));if(v)u.voice=v;u.rate=.95;synth.speak(u);}catch(e){}}
async function lookup(t){
  try{
    const r=await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=en&hl=en&dt=t&dt=bd&dt=rm&dj=1&q='+encodeURIComponent(t));
    if(!r.ok)throw 0;const j=await r.json();
    const tr=(j.sentences||[]).map(x=>x.trans||'').join('').trim();
    const tl=(j.sentences||[]).map(x=>x.src_translit||'').join('').trim();
    const dict=(j.dict||[]).map(d=>({pos:d.pos,terms:(d.terms||[]).slice(0,4),base:d.base_form}));
    if(tr)return {tr,tl,dict};
  }catch(e){}
  if('Translator' in self){trP=trP||Translator.create({sourceLanguage:'de',targetLanguage:'en'});const tr=await (await trP).translate(t);return {tr,tl:'',dict:[]};}
  throw new Error('offline');
}

/* ---------- definition: Gemini (Firebase AI Logic) → fallback Wiktionary ---------- */
function selCtx(){try{const r=document.getSelection().getRangeAt(0);let n=r.commonAncestorContainer;if(n.nodeType===3)n=n.parentNode;const el=n.closest('.snt,li,td,p')||n;return (el.textContent||'').trim().replace(/\s+/g,' ').slice(0,300);}catch(e){return '';}}
const DEFK='md-def:';
function defCache(k,v){try{if(v===undefined){const x=localStorage.getItem(DEFK+k);return x?JSON.parse(x):null;}localStorage.setItem(DEFK+k,JSON.stringify(v));}catch(e){return null;}}
function aiReady(ms){return new Promise(res=>{if(window.mdDefine)return res(true);const t=setTimeout(()=>res(false),ms);window.addEventListener('md-ai-ready',()=>{clearTimeout(t);res(true);},{once:true});});}
async function wikt(w){
  const tryW=async x=>{const r=await fetch('https://en.wiktionary.org/api/rest_v1/page/definition/'+encodeURIComponent(x.replace(/ /g,'_')));if(!r.ok)return null;const j=await r.json();return j.de||null;};
  let d=await tryW(w);if(!d&&w[0]===w[0].toLowerCase())d=await tryW(w[0].toUpperCase()+w.slice(1));if(!d&&w[0]!==w[0].toLowerCase())d=await tryW(w.toLowerCase());
  if(!d)throw new Error('none');
  const clean=h=>{const e=document.createElement('div');e.innerHTML=h||'';return e.textContent.trim();};
  const defs=[];d.forEach(p=>(p.definitions||[]).forEach(x=>{const t=clean(x.definition);if(t&&defs.length<3)defs.push({pos:p.partOfSpeech,t,ex:(x.examples||[]).map(clean)[0]||''});}));
  if(!defs.length)throw new Error('none');
  return {src:'Wiktionary',definition:defs.map(x=>(defs.length>1?'('+x.pos+') ':'')+x.t).join(' · '),usage:'',example:(defs.find(x=>x.ex)||{}).ex||''};
}
async function showDef(t,p,place){
  const box=$('#gai',p);if(!box)return;const key=t.toLowerCase();
  box.innerHTML='<div class="gsep"></div><div class="glang">Definition</div><div class="gload">Looking it up…</div>';place();
  let d=defCache(key);
  if(!d){
    try{if(await aiReady(4000))d=await window.mdDefine(t,selCtx());}catch(e){d=null;}
    if(!d){try{d=await wikt(t);}catch(e){d=null;}}
    if(d)defCache(key,d);
  }
  if(!p.isConnected)return;
  if(!d){box.innerHTML='';place();return;}
  box.innerHTML=`<div class="gsep"></div><div class="glang">Definition <span class="gsrc">(${esc(d.src)})</span></div>`
    +(d.lemma?`<div class="glemma">${esc(d.lemma)}</div>`:'')
    +`<div class="gdef">${esc(d.definition)}</div>`
    +((d.usage||d.example)?`<div class="gsep"></div><div class="glang">How / where it's used</div>${d.usage?`<div class="gdef">${esc(d.usage)}</div>`:''}${d.example?`<div class="gex">${esc(d.example)}</div>`:''}`:'');
  place();
}
$('#trBtn').onclick=()=>{
  const t=(document.getSelection().toString()||(selSnap&&selSnap.text)||'').trim().replace(/\s+/g,' ').slice(0,1500);if(!t)return;
  let r=null;try{r=document.getSelection().getRangeAt(0).getBoundingClientRect();}catch(e){}
  sayBtn.hidden=true;$$('.npop,.gdict').forEach(x=>x.remove());
  const short=t.split(' ').length<=3;
  const p=document.createElement('div');p.className='gdict';
  p.innerHTML=`<button class="gx" title="Close">×</button><div class="glang">German</div>
    <div class="gw"><button class="gsp" data-s="de" title="Listen">🔊</button><span class="gword">${esc(t.length>140?t.slice(0,140)+'…':t)}</span></div><div class="gtl" id="gtl"></div>
    <div class="glang">English</div><div class="gw"><button class="gsp" data-s="en" title="Listen" hidden>🔊</button><span class="gword gtr" id="gtr"><span class="gload">Translating…</span></span></div>
    <div class="gdl" id="gdl"></div>
    <div class="gai" id="gai"></div>
    <div class="gfoot"><span>Google Translate</span><a href="${gtUrl(t)}" target="_blank" rel="noopener">MORE »</a></div><i class="garrow"></i>`;
  document.body.appendChild(p);
  const W=document.documentElement.clientWidth,pw=p.offsetWidth;
  const cx=r?r.left+r.width/2:W/2;let left=Math.max(8,Math.min(cx-pw/2,W-pw-8));
  p.style.left=(left+window.scrollX)+'px';
  let below=true;
  const place=()=>{below=!r||r.top<p.offsetHeight+80;p.classList.toggle('below',below);p.style.top=(below?(r?r.bottom:100)+window.scrollY+12:(r.top+window.scrollY-p.offsetHeight-12))+'px';};p.querySelector('.garrow').style.left=Math.max(14,Math.min(cx-left-8,pw-30))+'px';place();
  let res=null;
  p.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.classList.contains('gx'))p.remove();if(b.dataset.s==='de')say(t);if(b.dataset.s==='en'&&res)sayEN(res.tr);};
  lookup(t).then(x=>{res=x;$('#gtr',p).textContent=x.tr;p.querySelector('[data-s="en"]').hidden=false;
      if(x.tl&&short)$('#gtl',p).textContent=x.tl;
      if(x.dict.length)$('#gdl',p).innerHTML=x.dict.map(d=>`<div class="gd"><i>${esc(d.pos)}</i><span>${esc(d.terms.join(', '))}</span></div>`).join('')+(x.dict[0].base&&x.dict[0].base.toLowerCase()!==t.toLowerCase()?`<div class="gbase">from <b>${esc(x.dict[0].base)}</b></div>`:'');
      place();})
    .catch(()=>{$('#gtr',p).innerHTML='<span class="gload">No connection. Open Google Translate below.</span>';});
  if(t.split(' ').length<=4)showDef(t,p,place);
};
document.addEventListener('mousedown',e=>{if(!e.target.closest('.gdict,#selbar'))$$('.gdict').forEach(x=>x.remove());});
$('#noteBtn').onclick=()=>{const t=(document.getSelection().toString()||(selSnap&&selSnap.text)||'').trim();if(!t)return;sayBtn.hidden=true;const q=t.replace(/\s+/g,' ').slice(0,400);let occ=0;try{occ=occOf(lastRange||document.getSelection().getRangeAt(0),q);}catch(e){}noteEditor({quote:q,occ});};
const novoice=()=>false?'<div class="novoice">No German voice found on this device. Android: Settings → Google Text-to-speech → install <b>Deutsch</b>. iPhone: Settings → Accessibility → Spoken Content → Voices → German. On a computer, Chrome or Edge has one built in.</div>':'';

/* ---------- data helpers ---------- */
const A12L=(window.A12&&window.A12.lessons)||[];
const L=window.LEARN||[],P=window.PRACTICE||{exam:[],wb:[]},R0=window.READING||[],CARDS=window.CARDS||[],LINKS=window.LINKS||[],XTRA=window.EXTRA||[];
/* level: 'all' = everything learned so far (A1.1 + A1.2 merged by topic) · 'A1.1' = only A1.1 */
let LV='all';try{LV=localStorage.getItem('md-lvl')||'all';}catch(e){}
const lvOK=x=>LV!=='A1.1'||!x||x==='A1.1';
const lTag=l=>'A1.2 · L'+(+l.id);
const tagHTML=(t,href)=>t?(href?`<a class="lvtag" href="${href}">${t}</a>`:`<span class="lvtag">${t}</span>`):'';
const exId=(set,n)=>set+'-'+n;
const strip=h=>{const d=document.createElement('div');d.innerHTML=h;return d.textContent;};
/* general topics = A1.1 topics + every A1.2 lesson topic folded into its home topic */
const TOP=(()=>{const T=L.map(t=>({...t,sections:t.sections.map(s=>({...s}))}));
  ((window.A12&&window.A12.newTopics)||[]).forEach(nt=>{if(!T.find(t=>t.num===nt.num))T.push({num:nt.num,title:nt.title,sub:nt.sub,sections:[]});});
  A12L.forEach(l=>l.topics.forEach(tp=>{const t=T.find(x=>x.num===tp.home);if(!t)return;
    const re=/<section><h2><span class="n">[^<]*<\/span>([\s\S]*?)<\/h2>([\s\S]*?)<\/section>/g;let m;
    while((m=re.exec(tp.learn)))t.sections.push({n:'',title:m[1],html:m[2],lvl:'A1.2',tag:lTag(l),src:'#a12-'+l.id+'-'+tp.id});}));
  T.sort((a,b)=>a.num.localeCompare(b.num));
  T.forEach(t=>t.sections.forEach((s,k)=>{if(!s.n)s.n=(+t.num)+'.'+(k+1);}));
  return T;})();
const tops=()=>TOP.map(t=>({...t,sections:t.sections.filter(s=>lvOK(s.lvl)),hasNew:t.sections.some(s=>s.lvl==='A1.2')})).filter(t=>t.sections.length);
const topicTags=t=>[...new Set(t.sections.filter(s=>s.tag).map(s=>s.tag))];
/* Üben categories: language topics + writing + reading + mixed */
const PCAT=[...TOP.map(t=>({id:t.num,title:t.title,sub:t.sub,learn:t.num})),
  {id:'w',title:'Writing: forms, emails, short texts',sub:'Write, then compare with the model answer'},
  {id:'r',title:'Reading',sub:'Read a text and answer'},
  {id:'x',title:'Mixed exam practice',sub:'Exam-style questions from all topics'}];
const PUNIT={exam:{'1':'01','2':'02','3':'03','4':'04','5':'05','6':'07','7':'08','8':'09','9':'w','10':'x','11':'r'},
  wb:{'1':'09','2':'02','3':'05','4':'07','5':'09','6':'07','7':'03','8':'04','9':'05','10':'09','11':'05','12':'09','13':'w'}};
const PEX={wb:{'1.2':'04','1.3':'05','1.4':'08','1.6':'01','3.1':'07','3.3':'10','3.4':'r','3.5':'08','4.5':'10','5.2':'12','5.4':'10','6.2':'10','6.4':'05','6.6':'09','7.4':'08','7.5':'05','8.5':'w','9.4':'09','10.4':'w','11.2':'r','11.3':'04','11.4':'02','12.3':'05','12.4':'07','12.5':'r','13.3':'x','13.4':'x','13.5':'x'}};
const catOf=(set,n)=>(PEX[set]&&PEX[set][n])||PUNIT[set][String(n).split('.')[0]]||'x';
const EXALL=(()=>{const out=[];
  Object.keys(P).forEach(s=>P[s].forEach(u=>u.ex.forEach(e=>out.push({...e,set:s,unit:u.num,cat:catOf(s,e.n),lvl:'A1.1',o:0}))));
  XTRA.forEach(e=>out.push({...e,set:'x',lvl:e.lvl||'A1.1',o:1}));
  A12L.forEach(l=>{l.topics.forEach(tp=>tp.ex.forEach(e=>out.push({...e,set:'a12-'+l.id,cat:tp.home||'x',lvl:'A1.2',tag:lTag(l),o:2})));
    (l.mix||[]).forEach(e=>out.push({...e,set:'a12-'+l.id,cat:'x',lvl:'A1.2',tag:lTag(l),o:2}));});
  return out;})();
const allEx=()=>EXALL.filter(e=>lvOK(e.lvl));
const unitOf=(set,num)=>(P[set]||[]).find(u=>u.num===num);
const myTexts=()=>Object.values(ST.texts||{}).filter(x=>!x.del).sort((a,b)=>(a.t||0)-(b.t||0)).map(x=>({id:'my-'+x.id,mine:x.id,lesson:x.lesson||'',page:x.page||'',title:x.title,topics:(x.lesson?'A1.2 · L'+(+x.lesson)+' · ':'')+(x.page?'My text · '+x.page:'My text'),text:x.text,gloss:x.gloss||'',q:[],hunt:[],lvl:x.lesson?'A1.2':'A1.1',tag:x.lesson?'A1.2 · L'+(+x.lesson):''}));
const RR=()=>[...myTexts(),...R0.map(r=>({...r,lvl:'A1.1'})),...A12L.flatMap(l=>(l.reading||[]).map(r=>({...r,title:r.title.replace(/\s*\(A1\.2[^)]*\)\s*$/,''),lvl:'A1.2',tag:lTag(l)})))].filter(r=>lvOK(r.lvl));
const DECK=()=>[...CARDS.map((c,i)=>({k:String(i),c,lvl:'A1.1'})),...A12L.flatMap(l=>(l.cards||[]).map((c,i)=>({k:'a12-'+l.id+'-c'+i,c,lvl:'A1.2',tag:lTag(l)})))].filter(x=>lvOK(x.lvl));
function setLevel(v){LV=v;try{localStorage.setItem('md-lvl',v);}catch(e){}QB=null;
  if(location.hash.startsWith('#a12'))location.hash='#home';else route();}

/* ---------- router ---------- */
function route(){
  stop();sayBtn.hidden=true;
  const h=(location.hash||'#home').slice(1).replace(/^\//,'')||'home';const parts=h.split('-');
  $$('#menu a').forEach(a=>a.classList.toggle('on',a.dataset.r===parts[0]));$$('#lvlsw a').forEach(a=>a.classList.toggle('on',parts[0]==='a12'?a.dataset.l==='a12':a.dataset.l===LV));
  $('#menu').classList.remove('open');
  const v={home,learn,practice,read,sounds,cards,exam,links,about,a12,quiz,notes}[parts[0]]||home;
  app.innerHTML='';v(parts[0]==='quiz'?[parts.slice(1).join('-')]:parts.slice(1));tagSpeak(app);sideToggle();backBar();try{applyNotes();}catch(e){}if(!(parts[0]==='learn'&&parts[2]))window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
function sideToggle(){const sd=$('.side',app);if(!sd)return;const cur=$('a.on',sd);
  const b=document.createElement('button');b.className='sidetoggle';b.innerHTML=`<b>☰ ${cur?esc([...cur.childNodes].filter(n=>!(n.classList&&(n.classList.contains('n')||n.classList.contains('done-tick')))).map(n=>n.textContent).join('').trim()):'Contents'}</b><span>▾ contents</span>`;
  b.onclick=()=>sd.classList.toggle('open');sd.prepend(b);
  $$('a',sd).forEach(a=>a.addEventListener('click',()=>sd.classList.remove('open')));}
$('#burger').onclick=()=>$('#menu').classList.toggle('open');
$$('#lvlsw a[data-l]').forEach(a=>{if(a.dataset.l!=='a12')a.onclick=e=>{e.preventDefault();setLevel(a.dataset.l);};});
const go=h=>{location.hash=h;};

/* ---------- HOME ---------- */
function home(){
  const ex=allEx(),done=ex.filter(e=>ST.done[exId(e.set,e.n)]).length,D=DECK(),known=D.filter(x=>ST.known[x.k]).length,T=tops();
  const last=A12L[A12L.length-1];
  app.innerHTML=`
  <section class="hero">
    <span class="eyebrow" style="color:#c8d4ea">Netzwerk neu · ${LV==='A1.1'?'A1.1 only · Chapters 1–6':'Everything so far · A1.1 + A1.2'}</span>
    <h1>Mein Deutsch</h1>
    <p>Everything from the course in one place, by topic: learn it, practise it, read and listen, train the sounds. Select any German text for 🔊, 🌐, 📝 or a highlight colour.</p>
    <div class="stats">
      <div class="stat"><b>${T.length}</b><span>topics</span></div>
      <div class="stat"><b>${done}/${ex.length}</b><span>exercises done</span></div>
      <div class="stat"><b>${known}/${D.length}</b><span>cards known</span></div>
      <div class="stat"><b>${RR().length}</b><span>texts to read</span></div>
    </div>
  </section>
  ${last&&LV!=='A1.1'?`<a class="a12banner" href="#a12-${last.id}"><span class="tag">A1.2 · Neu</span><b>Lektion ${+last.id}: ${last.title}</b><span>${last.date} · ${last.pages} → already added to the topics, tagged <i class="lvtag">${lTag(last)}</i></span></a>`:''}
  ${(()=>{const r=recs(1)[0];return r?`<section class="panel todo"><span class="tag">🎯 Next for you</span><b>${esc(r.s.label)}</b><span class="muted">${skReason(r.s,r.x)}</span><div class="row-btns"><a class="btn sm" href="#quiz">Smart Quiz</a><a class="btn sm ghost" href="${readHref(r.s)}">📖 Read</a></div></section>`:'';})()}
  <div class="tiles">
    ${tile('#quiz','🎯','Quiz',bankLv().length+' questions · see your progress and what to review')}
    ${tile('#learn','📘','Lernen','Every topic, from sounds to the Dativ.')}
    ${tile('#practice','✏️','Üben','Exercises by topic, with answers and short explanations.',ex.length?done/ex.length:0)}
    ${tile('#read','📖','Lesen & Hören','Short texts read aloud sentence by sentence.')}
    ${tile('#sounds','🔊','Aussprache','Letters, umlauts and combinations with audio.')}
    ${tile('#cards','🃏','Karteikarten','Random flashcards from every topic.',D.length?known/D.length:0)}
    ${tile('#exam','⏱️','Probetest','A fresh 20-question test + a writing task, 60 minutes.')}
    ${tile('#notes','📝','Notes & Highlights','Everything you marked, in one list.')}
  </div>
  <section class="panel"><h2 style="margin-bottom:8px">Continue with a topic</h2><div class="chips">${T.map(t=>`<a class="chip" href="#learn-${t.num}">${t.num} · ${strip(t.title)}${t.hasNew&&LV!=='A1.1'?' <i class="lvdot">A1.2</i>':''}</a>`).join('')}</div></section>`;
}
const tile=(href,ic,t,s,p)=>`<a class="tile" href="${href}"><span class="ic">${ic}</span><b>${t}</b><span>${s}</span>${p!==undefined?`<div class="bar"><i style="width:${Math.round(p*100)}%"></i></div>`:''}</a>`;

/* ---------- LEARN ---------- */
function learn(a){
  const T=tops();
  if(!a[0]){
    app.innerHTML=`<div class="pagehead"><span class="crumbs">Lernen</span><h1>Lernen · Learn</h1><p>${LV==='A1.1'?'Only A1.1 (Chapters 1–6).':'Everything learned so far, by topic. New things from A1.2 lessons go straight into the right topic, with a small tag like <span class="lvtag">A1.2 · L1</span>.'} Tap a German word in a table to hear it, or select any text.</p></div>
    <div class="tiles">${T.map(t=>`<a class="tile" href="#learn-${t.num}"><span class="ic" style="font:800 1rem var(--mono);color:var(--muted)">${t.num}</span><b>${t.title}</b><span>${esc(t.sub)} · ${t.sections.length} section${t.sections.length>1?'s':''}</span>${LV!=='A1.1'&&topicTags(t).length?`<span>${topicTags(t).map(x=>`<i class="lvtag">${x}</i>`).join(' ')}</span>`:''}</a>`).join('')}</div>`;return;}
  const i=T.findIndex(t=>t.num===a[0]);if(i<0)return go('learn');const t=T[i];
  const nEx=allEx().filter(e=>e.cat===t.num).length;
  const sks=(QZD.skills||[]).filter(s=>lvOK(s.lvl)&&skillTopic(s)===t.num);
  app.innerHTML=`<div class="split">
    <aside class="side"><span class="sh">Topics</span>${T.map(x=>`<a href="#learn-${x.num}" class="${x.num===t.num?'on':''}"><span class="n">${x.num}</span>${x.title}</a>`).join('')}
      <span class="sh">In this topic</span>${t.sections.map((s,k)=>`<a href="javascript:void 0" data-jump="${k}"><span class="n">${s.n}</span>${s.title}${s.tag?` <i class="lvdot">${s.tag.replace('A1.2 · ','')}</i>`:''}</a>`).join('')}</aside>
    <div class="learn" style="display:flex;flex-direction:column;gap:16px">
      <div class="pagehead"><span class="crumbs"><a href="#learn">Lernen</a> / Topic ${t.num}</span><h1>${t.title}</h1><p>${esc(t.sub)}</p></div>
      ${novoice()}
      <div class="topic-practice panel"><b>Practise this topic →</b>${nEx?`<a class="chip" href="#practice-${t.num}">✏️ Üben · ${nEx} exercises</a>`:''}${sks.map(s=>`<button class="chip" data-sk="${s.id}">🎯 Quiz · ${esc(s.label)}</button>`).join('')}${!nEx&&!sks.length?'<span class="muted">See Üben</span>':''}</div>
      ${t.sections.map((s,k)=>`<section id="sec-${k}"${s.tag?' class="isnew"':''}><h2><span class="n">${s.n}</span>${s.title}${tagHTML(s.tag,s.src)}</h2>${s.html}</section>`).join('')}
      <div class="pager">${i>0?`<a class="btn ghost" href="#learn-${T[i-1].num}">← ${strip(T[i-1].title)}</a>`:'<span></span>'}${i<T.length-1?`<a class="btn" href="#learn-${T[i+1].num}">${strip(T[i+1].title)} →</a>`:''}</div>
    </div></div>`;
  $$('[data-jump]').forEach(x=>x.onclick=()=>$('#sec-'+x.dataset.jump).scrollIntoView({behavior:'smooth',block:'start'}));
  $$('.topic-practice [data-sk]').forEach(b=>b.onclick=()=>startQuiz('skill',b.dataset.sk,qN()));
  if(a[1]!=null&&$('#sec-'+a[1])){const sec=$('#sec-'+a[1]);setTimeout(()=>{sec.scrollIntoView({block:'start'});window.scrollBy(0,-70);sec.classList.add('flash');setTimeout(()=>sec.classList.remove('flash'),1800);},60);}
  $$('.learn .cell, .learn .fix .ok, .learn .ck span, .learn .day b, .learn .season b, .learn .num .w, .learn .ords div, .learn .letter p').forEach(el=>el.addEventListener('click',()=>{if(document.getSelection().toString().trim())return;say(el.textContent,el);}));
}

/* ---------- PRACTICE (by topic) ---------- */
function practice(a){
  if(a[0]&&P[a[0]]){const u=unitOf(a[0],a[1]);return go('practice-'+(u?catOf(a[0],u.ex[0].n):'01'));}
  const ex=allEx();
  const cats=PCAT.map(c=>({...c,ex:ex.filter(e=>e.cat===c.id).sort((x,y)=>x.o-y.o)})).filter(c=>c.ex.length);
  const dn=c=>c.ex.filter(e=>ST.done[exId(e.set,e.n)]).length;
  if(!a[0]){
    app.innerHTML=`<div class="pagehead"><span class="crumbs">Üben</span><h1>Üben · Practice</h1><p>All exercises, sorted by topic. Type or think your answer, then press <b>Check</b>: the answer opens with Words · Say it · Rule · Tip. ${LV!=='A1.1'?'Exercises from A1.2 lessons carry a small tag.':''}</p></div>
    <div class="tiles">${cats.map(c=>`<a class="tile" href="#practice-${c.id}"><span class="ic" style="font:800 1rem var(--mono);color:var(--muted)">${/^\d/.test(c.id)?c.id:c.id==='w'?'✍':c.id==='r'?'📖':'★'}</span><b>${c.title}</b><span>${c.ex.length} exercises${c.ex.some(e=>e.tag)&&LV!=='A1.1'?` · ${[...new Set(c.ex.filter(e=>e.tag).map(e=>e.tag))].map(x=>`<i class="lvtag">${x}</i>`).join(' ')}`:''}</span><div class="bar"><i style="width:${Math.round(dn(c)/c.ex.length*100)}%"></i></div></a>`).join('')}</div>`;return;}
  const ci=Math.max(0,cats.findIndex(c=>c.id===a[0]));const c=cats[ci];
  const lab=/^\d/.test(c.id)?String(+c.id):c.id.toUpperCase();
  const lt=c.learn&&TOP.find(t=>t.num===c.learn);
  app.innerHTML=`<div class="split">
    <aside class="side"><span class="sh">Üben · Topics</span>${cats.map(x=>`<a href="#practice-${x.id}" class="${x===c?'on':''}"><span class="n">${/^\d/.test(x.id)?x.id:x.id==='w'?'✍':x.id==='r'?'📖':'★'}</span>${x.title}${dn(x)===x.ex.length?'<span class="done-tick">✓</span>':''}</a>`).join('')}</aside>
    <div style="display:flex;flex-direction:column;gap:14px">
      <div class="pagehead"><span class="crumbs"><a href="#practice">Üben</a> / ${esc(strip(c.title))}</span><h1>${c.title}</h1><p>${esc(c.sub||'')} · ${c.ex.length} exercises · ${dn(c)} done</p>
      ${lt?`<div class="row-btns"><a class="chip" href="#learn-${lt.num}">📖 Explanation: ${lt.title}</a></div>`:''}
      <div class="row-btns"><button class="btn sm ghost" id="openAll">Show all answers</button><button class="btn sm ghost" id="closeAll">Hide all answers</button>${c.ex.some(e=>e.cls)?`<button class="btn sm ghost clsf" id="clsOnly">📘 Only exercises from class (${c.ex.filter(e=>e.cls).length})</button>`:''}</div></div>
      <div class="exlist">${c.ex.map((e,k)=>exCard(e.set,e,lab+'.'+(k+1),e.tag)).join('')}</div>
      <div class="pager">${ci>0?`<a class="btn ghost" href="#practice-${cats[ci-1].id}">← ${strip(cats[ci-1].title)}</a>`:'<span></span>'}${ci<cats.length-1?`<a class="btn" href="#practice-${cats[ci+1].id}">${strip(cats[ci+1].title)} →</a>`:''}</div>
    </div></div>`;
  wireCards();
  $('#openAll').onclick=()=>$$('.excard').forEach(c=>openCard(c,true));
  $('#closeAll').onclick=()=>$$('.excard').forEach(c=>c.classList.remove('open'));
  clsFilter();
}
function clsFilter(){const b=$('#clsOnly');if(!b)return;b.onclick=()=>{const on=b.classList.toggle('on');$$('.exlist').forEach(x=>x.classList.toggle('clsonly',on));};}
function exCard(set,e,disp,tag){
  const id=exId(set,e.n);let body=e.body;
  body=body.replace(/<span class="blank( wide)?"><\/span>/g,(m,w)=>`<input class="gap${w?' wide':''}" type="text" autocomplete="off" spellcheck="false">`);
  body=body.replace(/<div class="lines">(<i><\/i>)+<\/div>/g,'<textarea placeholder="Schreib hier …" spellcheck="false"></textarea>');
  body=body.replace(/<div class="formgrid">([\s\S]*?)<\/div>/g,(m,inner)=>'<div class="formgrid">'+inner.replace(/<i><\/i>/g,'<input type="text" autocomplete="off">')+'</div>');
  return `<article class="excard${ST.done[id]?' isdone':''}${e.cls?' iscls':''}" data-id="${id}" data-key="${(e.key||[]).join('')}">
    ${e.cls?`<div class="clstag">📘 Im Unterricht · ${esc(e.cls)}</div>`:''}<h3><span class="n">${disp||e.n}</span>${e.title}${tag&&LV!=='A1.1'?`<span class="lvtag">${tag}</span>`:''}</h3>
    ${e.inst?`<p class="inst">${e.inst}</p>`:''}<div class="exbody">${body}</div>
    <div class="row-btns"><button class="btn sm chk">Check</button><button class="btn sm ghost dn">${ST.done[id]?'✓ Done':'Mark as done'}</button><span class="mcqscore"></span></div>
    <div class="ans">${e.ans}</div></article>`;
}
function openCard(c,force){
  const open=force||!c.classList.contains('open');c.classList.toggle('open',open);
  const key=c.dataset.key;
  if(key&&open){let right=0;$$('.mcq > div',c).forEach((q,qi)=>{const k='abcd'.indexOf(key[qi]);$$('.opts span',q).forEach((o,oi)=>{o.classList.toggle('right',oi===k);o.classList.toggle('wrong',o.classList.contains('sel')&&oi!==k);});if($$('.opts span',q)[k]&&$$('.opts span',q)[k].classList.contains('sel'))right++;});$('.mcqscore',c).textContent=right+' / '+key.length;}
  $('.chk',c).textContent=c.classList.contains('open')?'Hide answer':'Check';
}
function wireCards(){
  $$('.excard').forEach(c=>{
    $('.chk',c).onclick=()=>openCard(c);
    $('.dn',c).onclick=()=>{const id=c.dataset.id;if(ST.done[id])delete ST.done[id];else ST.done[id]=1;save();c.classList.toggle('isdone',!!ST.done[id]);$('.dn',c).textContent=ST.done[id]?'✓ Done':'Mark as done';};
    $$('.mcq .opts span',c).forEach(o=>o.onclick=()=>{if(c.classList.contains('open'))return;$$('span',o.parentElement).forEach(x=>x.classList.remove('sel'));o.classList.add('sel');});
    $$('.letter p',c).forEach(p=>p.onclick=()=>say(p.textContent,p));
  });
}

/* ---------- READ ---------- */
function read(a){
  const id=a.join('-');const RL=RR();
  if(id==='new'||id.startsWith('new-'))return textForm(null,id.slice(4));
  if(id.startsWith('edit-'))return textForm(id.slice(5));
  if(!id){app.innerHTML=`<div class="pagehead"><span class="crumbs">Lesen &amp; Hören</span><h1>Lesen &amp; Hören</h1><p>Short A1 texts. Listen first without reading, then read along, then answer the questions. Tap a sentence to hear it; select a word to hear or translate just that word.</p></div>
    <div class="tiles"><a class="tile addtext" href="#read-new"><span class="ic">➕</span><b>Add your own text</b><span>Paste or type any text (from the book, the teacher, anywhere). It gets audio, translation, notes and highlights, and is saved to your account.</span></a>${RL.map(r=>`<a class="tile" href="#read-${r.id}"><span class="ic">📖</span><b>${esc(r.title)}</b><span>${esc(r.topics.replace(/^A1\.2 · L\d+ · /,''))}</span>${r.tag?`<span><i class="lvtag">${r.tag}</i>${r.cls?` <i class="clstag sm">📘 ${esc(r.cls)}</i>`:''}</span>`:''}${r.mine?'<span><i class="mytag">✍ My text</i></span>':''}</a>`).join('')}</div>`;return;}
  const i=RL.findIndex(r=>r.id===id);if(i<0)return go('read');const r=RL[i];
  textBlock(r,app,`<div class="pagehead"><span class="crumbs"><a href="#read">Lesen &amp; Hören</a> / ${esc(r.title)}</span><h1>${esc(r.title)}${r.tag?tagHTML(r.tag):''}</h1><p>${esc(r.topics)}</p>${r.mine?`<div class="row-btns"><a class="btn sm ghost" href="#read-edit-${r.mine}">✎ Edit text</a></div>`:''}${r.cls?`<div class="clstag">📘 Im Unterricht · ${esc(r.cls)} — retold in simple words; the original is in your book.</div>`:''}</div>`,`<div class="pager">${i>0?`<a class="btn ghost" href="#read-${RL[i-1].id}">← ${esc(RL[i-1].title)}</a>`:'<span></span>'}${i<RL.length-1?`<a class="btn" href="#read-${RL[i+1].id}">${esc(RL[i+1].title)} →</a>`:''}</div>`);
}

function textForm(eid,preL){
  const x=eid&&ST.texts&&ST.texts[eid];const curL=x?(x.lesson||''):(preL||'');
  app.innerHTML=`<div class="pagehead"><span class="crumbs"><a href="#read">Lesen &amp; Hören</a> / ${x?'Edit':'Add your own text'}</span><h1>${x?'✎ Edit text':'➕ Add your own text'}</h1><p>Paste or type a text. Line breaks and punctuation are kept; each sentence becomes tappable audio.</p></div>
  <section class="panel textform">
    <label>Title<input id="tt" type="text" placeholder="e.g. Lauras Praktikum" value="${x?esc(x.title):''}"></label>
    <label>Where it's from (optional)<input id="tp" type="text" placeholder="e.g. Kursbuch S. 82 · 2a" value="${x?esc(x.page||''):''}"></label>
    <label>Put it in<select id="tl"><option value="">Lesen &amp; Hören only (no lesson)</option>${A12L.map(l=>`<option value="${l.id}"${curL===l.id?' selected':''}>A1.2 · Lektion ${+l.id} · ${l.date}</option>`).join('')}</select></label>
    <label>Text<textarea id="tx" rows="12" placeholder="Paste the German text here…">${x?esc(x.text):''}</textarea></label>
    <label>Words to remember (optional)<input id="tg" type="text" placeholder="die Firma = company · viel los = busy" value="${x?esc(x.gloss||''):''}"></label>
    <div class="row-btns"><button class="btn" id="tsave">Save</button><a class="btn ghost" href="#read">Cancel</a>${x?'<button class="btn ghost danger" id="tdel">Delete</button>':''}</div>
    <p class="muted" id="tmsg"></p></section>`;
  $('#tsave').onclick=()=>{const title=$('#tt').value.trim(),text=$('#tx').value.replace(/\r/g,'').trim();
    if(!title||!text){$('#tmsg').textContent='Please write a title and the text.';return;}
    ST.texts=ST.texts||{};const now=Date.now();const id=eid||('t'+now.toString(36));
    const lesson=$('#tl').value;ST.texts[id]={id,title,text,lesson,page:$('#tp').value.trim(),gloss:$('#tg').value.trim(),t:x?x.t:now,u:now};save();
    if(lesson){const L=A12L.find(l=>l.id===lesson);const k=L.reading.length+myTexts().filter(t=>t.lesson===lesson).findIndex(t=>t.mine===id);location.hash='#a12-'+lesson+'-text'+k;}else location.hash='#read-my-'+id;};
  const d=$('#tdel');if(d){let armed=false;d.onclick=()=>{if(!armed){armed=true;d.textContent='Tap again to delete';return;}ST.texts[eid]={id:eid,del:true,u:Date.now()};save();location.hash='#read';};}
}
const selActive=()=>{const s=document.getSelection();return s&&s.toString().trim().length>0;};
function textBlock(r,box,head,foot){
  const sents=(r.text.match(/[^.!?]+(?:[.!?]+[“"]?|$)\s*/g)||[r.text]).filter(x=>x.trim());
  box.innerHTML=`${head}
  ${novoice()}
  <div class="row-btns"><button class="btn" id="playAll">▶ Listen to the whole text</button><label class="chip" style="cursor:pointer"><input type="checkbox" id="hide" style="margin-right:6px">Hide the text (listening only)</label></div>
  <div class="rtext" id="rt">${sents.map((s,k)=>`<span class="snt" data-k="${k}">${esc(s)}</span>`).join('')}</div>
  ${r.gloss?`<p class="gloss-box">${esc(r.gloss)}</p>`:''}
  ${r.q.length?`<section class="panel"><h2>Fragen</h2><div class="qa" style="margin-top:8px">${r.q.map(([q,an],k)=>`<details><summary>${k+1}. ${esc(q)}</summary><p>${esc(an)}</p></details>`).join('')}</div></section>`:''}
  ${r.hunt.length?`<section class="panel"><h2>Find in the text</h2><p class="muted" style="margin:2px 0 6px;font-size:.88rem">The answers list <b>everything</b> in the text, even when the task asks for only a few.</p><div class="qa" style="margin-top:8px">${r.hunt.map(([q,an])=>`<details><summary>${esc(q)}</summary><p>${esc(an)}</p></details>`).join('')}</div></section>`:''}
  ${foot||''}`;
  /* a click reads the sentence; a selection (a word or part of a sentence) is left for 🔊 / 🌐 / 📝 */
  let downAt=null;
  $$('.snt',box).forEach(s=>{s.addEventListener('mousedown',e=>{downAt=[e.clientX,e.clientY];});
    s.onclick=e=>{const moved=downAt&&Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1])>4;if(moved||selActive()||e.detail>1)return;say(s.textContent,s);};});
  $('#playAll',box).onclick=()=>sayList($$('.snt',box).map(s=>[s.textContent,s]));
  $('#hide',box).onchange=e=>{$('#rt',box).style.filter=e.target.checked?'blur(7px)':'';};
}

/* ---------- SOUNDS ---------- */
function sounds(){
  const S=window.SOUNDS||{};
  const sec=(id,title,sub,wide)=>`<div class="shead"><h2>${title}</h2><button class="play" data-sec="${id}">▶ Play all</button></div>${sub?`<p style="color:var(--muted)">${sub}</p>`:''}<div class="sgrid${wide?' wide':''}" id="s-${id}"></div>`;
  app.innerHTML=`<div class="pagehead"><span class="crumbs">Aussprache</span><h1>Aussprache · Pronunciation</h1><p>Tap a card to hear it, or tap one word. The voice is your device's German voice (on Android the same Google voice as Google Translate). For native speakers, see the DW videos in <a href="#links">Links</a>.</p></div>
  ${novoice()}
  ${sec('abc','1 · Das Alphabet','Letter names. Practise spelling your name.')}
  ${sec('uml','2 · Umlaute &amp; ß','Without the dots it\'s a different word.',1)}
  ${sec('vow','3 · Long &amp; short vowels','Long before one consonant or h, short before a double consonant.',1)}
  ${sec('comb','4 · Letter combinations','The key to reading correctly.',1)}
  ${sec('cons','5 · Tricky consonants','',1)}
  ${sec('pairs','6 · Pairs that sound different','Listen, then repeat both.',1)}
  ${sec('sent','7 · Sentences from the course','Shadowing: play, pause, repeat at the same speed.',1)}
  ${LV!=='A1.1'?A12L.filter(l=>(l.sounds||[]).length).map(l=>sec('a12'+l.id,`${7+(+l.id)} · New in ${lTag(l)} <span class="lvtag">${lTag(l)}</span>`,esc(l.title.replace(/&amp;/g,'&')),1)).join(''):''}`;
  const card=(id,big,nm,hint,words,sayL,cls)=>{const c=document.createElement('div');c.className='scard'+(cls?' '+cls:'');
    c.innerHTML=`<b>${big}</b>${nm?`<span class="nm">${nm}</span>`:''}${hint?`<span class="hint">${hint}</span>`:''}${words&&words.length?`<div class="ex">${words.map(w=>`<span>${w}</span>`).join('')}</div>`:''}`;
    c._say=sayL;c.onclick=e=>{if(e.target.tagName==='SPAN'&&e.target.parentElement.classList.contains('ex')){e.stopPropagation();say(e.target.textContent,e.target);return;}sayList(sayL.map(s=>[s,c]));};
    $('#s-'+id).appendChild(c);};
  (S.ABC||[]).forEach(([l,n,w])=>card('abc',l,n,'',[w],[l,w]));
  (S.UML||[]).forEach(([l,h,n,ws])=>card('uml',l,'',h,ws,[n,...ws],'um'));
  (S.VOW||[]).forEach(([l,h,ws])=>card('vow',l,'',h,ws,ws));
  (S.COMB||[]).forEach(([l,h,ws])=>card('comb',l,'',h,ws,ws));
  (S.CONS||[]).forEach(([l,h,ws])=>card('cons',l,'',h,ws,ws));
  (S.PAIRS||[]).forEach(([l,h,ws])=>card('pairs',l,'',h,ws,[...ws,...ws]));
  (S.SENT||[]).forEach(([s])=>{const c=document.createElement('div');c.className='scard';c.innerHTML=`<span style="font-weight:700">${s}</span>`;c._say=[s];c.onclick=()=>say(s,c);$('#s-sent').appendChild(c);});
  if(LV!=='A1.1')A12L.forEach(l=>(l.sounds||[]).forEach(([lb,h,ws])=>card('a12'+l.id,lb,'',h,ws,ws)));
  $$('.play').forEach(b=>b.onclick=()=>{const items=[];$$('#s-'+b.dataset.sec+' .scard').forEach(c=>(c._say||[]).forEach(s=>items.push([s,c])));sayList(items);});
}

/* ---------- FLASHCARDS (all topics; A1.2 cards tagged) ---------- */
function cards(){
  const D=DECK(),byK={};D.forEach(x=>byK[x.k]=x);
  const cats=['All',...new Set(D.map(x=>x.c[0]))];if(!cats.includes(ST.cat))ST.cat='All';
  const pool=()=>D.filter(x=>ST.cat==='All'||x.c[0]===ST.cat).map(x=>x.k);
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  ST.queue=(ST.queue||[]).map(String);
  {const pk=pool(),miss=pk.filter(k=>!ST.known[k]&&!ST.queue.includes(k));miss.forEach(k=>ST.queue.splice(Math.floor(Math.random()*(ST.queue.length+1)),0,k));}
  const newQ=()=>{ST.queue=shuffle(pool().filter(k=>!ST.known[k]));save();};
  app.innerHTML=`<div class="pagehead"><span class="crumbs">Karteikarten</span><h1>Karteikarten · Flashcards</h1><p>Random order, all topics${LV==='A1.1'?' (A1.1 only)':''}. "Again" brings the card back a few cards later; "I knew it" removes it from this round. Progress is saved to your account.</p></div>
  <div class="chips" id="cats"></div><div class="tile" style="padding:8px 14px;cursor:default"><div class="bar" style="margin:0"><i id="fcbar"></i></div><span id="fcstat" style="font:500 .8rem var(--mono)"></span></div>
  <div class="fc" id="fc"><span class="cat" id="fcat"></span><div class="front" id="ffront"></div><div class="back"><div class="a" id="fans"></div><div class="t" id="ftip"></div><button class="btn sm ghost" id="fsay" style="margin-top:10px">🔊 Hear the answer</button></div><div class="hintline">tap to show the answer</div></div>
  <div class="fcbtns" id="fcb"></div><div class="row-btns" style="justify-content:center"><button class="ghostbtn" id="fcreset">Reset progress</button></div>`;
  let flipped=false;
  function draw(){
    $('#cats').innerHTML=cats.map(c=>{const ks=D.filter(x=>c==='All'||x.c[0]===c).map(x=>x.k);return `<button class="chip${c===ST.cat?' on':''}" data-c="${c}">${c} ${ks.filter(k=>ST.known[k]).length}/${ks.length}</button>`;}).join('');
    $$('#cats .chip').forEach(b=>b.onclick=()=>{ST.cat=b.dataset.c;newQ();draw();});
    const p=pool(),k=p.filter(x=>ST.known[x]).length;$('#fcbar').style.width=(p.length?k/p.length*100:0)+'%';$('#fcstat').textContent=k+' / '+p.length+' known · '+ST.queue.length+' left in this round';
    ST.queue=ST.queue.filter(x=>p.includes(x)&&!ST.known[x]);if(!ST.queue.length&&k<p.length)newQ();
    flipped=false;$('#fc').classList.remove('flipped');
    if(!ST.queue.length){$('#ffront').textContent='Deck done ✓';$('#fcat').textContent=ST.cat;$('#fcb').innerHTML='<button class="show" id="again2">Shuffle and start again</button>';$('#again2').onclick=()=>{p.forEach(x=>delete ST.known[x]);newQ();draw();};return;}
    const x=byK[ST.queue[0]],c=x.c;$('#fcat').innerHTML=esc(c[0])+(x.tag&&LV!=='A1.1'?` <i class="lvtag">${x.tag}</i>`:'');$('#ffront').innerHTML=c[1];$('#fans').innerHTML=c[2];$('#ftip').innerHTML=c[3]||'';
    $('#fcb').innerHTML='<button class="show" id="fshow">Show answer</button>';$('#fshow').onclick=flip;
  }
  function flip(){if(flipped||!ST.queue.length)return;flipped=true;$('#fc').classList.add('flipped');
    $('#fcb').innerHTML='<button class="again" id="fag">✗ Again</button><button class="know" id="fkn">✓ I knew it</button>';
    $('#fag').onclick=()=>{const i=ST.queue.shift();ST.queue.splice(Math.min(ST.queue.length,3+Math.floor(Math.random()*4)),0,i);save();draw();};
    $('#fkn').onclick=()=>{const i=ST.queue.shift();ST.known[i]=1;save();draw();};}
  $('#fc').onclick=e=>{if(e.target.id==='fsay'||selActive())return;flip();};
  $('#fsay').onclick=()=>say(strip($('#fans').innerHTML),$('#fans'));
  let armed=false;$('#fcreset').onclick=()=>{if(!armed){armed=true;$('#fcreset').textContent='Tap again to reset';setTimeout(()=>{armed=false;$('#fcreset').textContent='Reset progress';},3000);return;}pool().forEach(k=>delete ST.known[k]);newQ();$('#fcreset').textContent='Reset progress';draw();};
  if(!ST.queue.length)newQ();draw();
}

/* ---------- EXAM ---------- */
let examTimer=null;
function mcqPool(src){
  const out=[];
  (src||allEx()).filter(e=>e.key&&e.key.length).forEach(e=>{
    const d=document.createElement('div');d.innerHTML=e.body.replace(/<span class="blank"><\/span>/g,'_____');const a=document.createElement('div');a.innerHTML=e.ans;
    const why=$$('ol.whyl li',a).map(li=>li.textContent);
    $$('.mcq > div',d).forEach((q,qi)=>{const stem=$('p',q).textContent.replace(/^\d+\.\s*/,'');const opts=$$('.opts span',q).map(s=>s.textContent.replace(/^[a-d]\)\s*/,''));const k='abcd'.indexOf(e.key[qi]);if(k>=0)out.push({stem,opts,k,why:why[qi]||'',n:e.n,qi});});
  });return out;
}
function writePool(){return allEx().filter(e=>/<div class="lines">/.test(e.body)&&/Model/.test(e.ans));}
function exam(){
  if(examTimer)clearInterval(examTimer);
  const pool=mcqPool(),wp=writePool();
  app.innerHTML=`<div class="pagehead"><span class="crumbs">Probetest</span><h1>Probetest · Practice test</h1><p>A new random test every time: <b>20 multiple-choice questions</b> (4 marks each = 80) from a pool of ${pool.length}, and <b>one writing task</b> (20 marks, self-check with a model). 60 minutes.</p></div>
  <div class="panel row-btns"><button class="btn" id="start">Start a new test</button><span style="color:var(--muted)">Nothing is sent anywhere; the result stays on this page.</span></div>`;
  $('#start').onclick=()=>run(pool,wp);
}
function run(pool,wp){
  const qs=pool.slice().sort(()=>Math.random()-.5).slice(0,20).map(q=>{const order=[0,1,2,3].slice(0,q.opts.length).sort(()=>Math.random()-.5);return {...q,order,sel:null};});
  const w=wp[Math.floor(Math.random()*wp.length)];
  let end=Date.now()+60*60000;
  app.innerHTML=`<div class="panel row-btns" style="position:sticky;top:64px;z-index:5"><span class="timer" id="tm">60:00</span><span style="color:var(--muted)" id="cnt">0 / 20 answered</span><button class="btn ok" id="sub" style="margin-left:auto">Submit</button></div>
  <section class="panel"><h2>Part 1 · Multiple choice <span style="font:500 .8rem var(--mono);color:var(--muted)">80 marks</span></h2>
  ${qs.map((q,i)=>`<div class="examq mcq" data-i="${i}"><p class="stem">${i+1}. ${esc(q.stem)}</p><div class="opts">${q.order.map((o,j)=>`<span data-o="${o}">${'abcd'[j]}) ${esc(q.opts[o])}</span>`).join('')}</div></div>`).join('')}</section>
  <section class="panel"><h2>Part 2 · Writing <span style="font:500 .8rem var(--mono);color:var(--muted)">20 marks</span></h2><p style="margin-top:6px"><b>${w.title}</b> · ${w.inst}</p><textarea id="wr" style="width:100%;min-height:170px;margin-top:8px;font:inherit;border:1.5px solid var(--line);border-radius:10px;padding:10px" placeholder="Schreib hier …"></textarea></section>`;
  $$('.examq').forEach(q=>$$('.opts span',q).forEach(o=>o.onclick=()=>{if(q.dataset.locked)return;$$('.opts span',q).forEach(x=>x.classList.remove('sel'));o.classList.add('sel');qs[+q.dataset.i].sel=+o.dataset.o;$('#cnt').textContent=qs.filter(x=>x.sel!==null).length+' / 20 answered';}));
  const tick=()=>{const ms=end-Date.now();if(ms<=0){finish();return;}const m=Math.floor(ms/60000),s=Math.floor(ms%60000/1000);$('#tm').textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');$('#tm').classList.toggle('low',ms<300000);};
  tick();examTimer=setInterval(tick,1000);
  $('#sub').onclick=finish;
  function finish(){
    clearInterval(examTimer);examTimer=null;
    const right=qs.filter(q=>q.sel===q.k).length;
    $$('.examq').forEach(qe=>{const q=qs[+qe.dataset.i];qe.dataset.locked=1;$$('.opts span',qe).forEach(o=>{const v=+o.dataset.o;o.classList.toggle('right',v===q.k);o.classList.toggle('wrong',v===q.sel&&v!==q.k);});if(q.why)qe.insertAdjacentHTML('beforeend',`<p style="color:var(--muted);font-size:.9rem;margin-top:4px"><b style="color:var(--ok)">Why:</b> ${esc(q.why)}</p>`);});
    $('#sub').replaceWith(Object.assign(document.createElement('button'),{className:'btn',textContent:'New test',onclick:()=>exam()}));
    const panel=document.createElement('section');panel.className='panel';
    panel.innerHTML=`<h2>Result</h2><div class="scoregrid" style="margin-top:8px"><div><b>Part 1</b><span>${right*4}/80</span></div><div><b>Correct</b><span>${right}/20</span></div></div>
    <h3 style="margin-top:14px">Your text</h3><p style="white-space:pre-wrap;background:var(--bg);border-radius:10px;padding:10px">${esc($('#wr').value||'(empty)')}</p>
    <h3 style="margin-top:10px">Model answer &amp; notes</h3><div class="excard open" style="box-shadow:none;border:0;padding:0"><div class="ans">${w.ans}</div></div>`;
    app.insertBefore(panel,app.children[1]);window.scrollTo({top:0,behavior:'smooth'});
  }
}


/* ---------- A1.2 LESSONS (kept apart from A1.1 until the level ends) ---------- */
const sayWire=box=>$$('.cell, .letter p',box).forEach(el=>el.addEventListener('click',()=>say(el.textContent,el)));
function a12(a){
  const N=A12L;
  if(!a[0]){
    app.innerHTML=`<div class="pagehead"><span class="crumbs">A1.2</span><h1>A1.2 · Lektionen</h1><p>${esc(window.A12.book)}. One page per class, in order. Each lesson: topics with explanation, audio and exercises, texts to read and hear, flashcards and a mixed review. Everything from each lesson is also added straight away to the general topics (Lernen, Üben, Quiz, Karten, Lesen &amp; Hören, Aussprache, Probetest) with a tag like <span class="lvtag">A1.2 · L1</span>.</p></div>
    ${N.length?`<div class="lessonlist">${N.slice().reverse().map(l=>{const ex=a12Ex(l),d=ex.filter(e=>ST.done[e.id]).length;return `<a class="lesson" href="#a12-${l.id}"><span class="num">${+l.id}</span><div><b>${l.title}${l.new&&l===N[N.length-1]?' <span class="neu">Neu</span>':''}</b><span>${l.date} · ${esc(l.chapter)} · ${esc(l.pages)}</span><span>${l.topics.map(t=>t.title).join(' · ')}</span><div class="bar"><i style="width:${ex.length?Math.round(d/ex.length*100):0}%"></i></div></div></a>`;}).join('')}</div>`:'<p class="panel">The first lesson appears here after the first class.</p>'}`;return;}
  const li=N.findIndex(l=>l.id===a[0]);if(li<0)return go('a12');const l=N[li];
  const sub=a[1]||'',tp=l.topics.find(t=>t.id===sub);
  const RD=[...l.reading,...myTexts().filter(t=>t.lesson===l.id)];
  const ex=a12Ex(l),d=ex.filter(e=>ST.done[e.id]).length;
  const side=`<aside class="side"><span class="sh">Lektion ${+l.id} · ${l.date}</span>
    <a href="#a12-${l.id}" class="${!sub?'on':''}"><span class="n">⌂</span>Overview</a>
    ${l.topics.map(t=>{const te=t.ex.every(e=>ST.done['a12-'+l.id+'-'+e.n]);return `<a href="#a12-${l.id}-${t.id}" class="${t===tp?'on':''}"><span class="n">${t.id.toUpperCase()}</span>${t.title}${te?'<span class="done-tick">✓</span>':''}</a>`;}).join('')}
    ${RD.map((r,k)=>`<a href="#a12-${l.id}-text${k}" class="${sub==='text'+k?'on':''}"><span class="n">📖</span>${esc(r.mine?r.title:r.title.replace(/\s*\(.*\)$/,''))}</a>`).join('')}
    <a href="#a12-${l.id}-karten" class="${sub==='karten'?'on':''}"><span class="n">🃏</span>Karteikarten</a>
    <a href="#a12-${l.id}-mix" class="${sub==='mix'?'on':''}"><span class="n">★</span>Lesson review</a>
    <span class="sh">Other lessons</span>${N.map(x=>`<a href="#a12-${x.id}" class="${x===l?'on':''}"><span class="n">${+x.id}</span>${x.title}</a>`).join('')}
    <a href="#a12"><span class="n">≡</span>All A1.2 lessons</a></aside>`;
  const crumbs=t=>`<span class="crumbs"><a href="#a12">A1.2</a> / <a href="#a12-${l.id}">Lektion ${+l.id}</a>${t?' / '+t:''}</span>`;
  const order=['',...l.topics.map(t=>t.id),...RD.map((r,k)=>'text'+k),'karten','mix'];
  const label=k=>k===''?'Overview':(l.topics.find(t=>t.id===k)||{}).title||(k==='karten'?'Karteikarten':k==='mix'?'Lesson review':esc(RD[+k.slice(4)].mine?RD[+k.slice(4)].title:RD[+k.slice(4)].title.replace(/\s*\(.*\)$/,'')));
  const oi=order.indexOf(sub);
  const pager=`<div class="pager">${oi>0?`<a class="btn ghost" href="#a12-${l.id}${order[oi-1]?'-'+order[oi-1]:''}">← ${label(order[oi-1])}</a>`:'<span></span>'}${oi<order.length-1?`<a class="btn" href="#a12-${l.id}-${order[oi+1]}">${label(order[oi+1])} →</a>`:''}</div>`;
  let main='';
  if(!sub){
    main=`<div class="pagehead">${crumbs()}<h1>Lektion ${+l.id} · ${l.title}${l.new&&li===N.length-1?' <span class="neu">Neu</span>':''}</h1><p>${l.date} · ${esc(l.chapter)} · ${esc(l.pages)}</p><p style="margin-top:6px">${l.summary}</p>
      <div class="bar" style="max-width:320px"><i style="width:${ex.length?Math.round(d/ex.length*100):0}%"></i></div><span class="muted" style="font:500 .8rem var(--mono)">${d} / ${ex.length} exercises done</span></div>
    <div class="tiles">${l.topics.map(t=>{const n=t.ex.filter(e=>ST.done['a12-'+l.id+'-'+e.n]).length;return `<a class="tile" href="#a12-${l.id}-${t.id}"><span class="ic" style="font:800 1rem var(--mono);color:var(--muted)">${t.id.toUpperCase()}</span><b>${t.title}</b><span>${esc(t.sub)} · ${t.ex.length} exercises${t.ex.some(e=>e.cls)?` · 📘 ${t.ex.filter(e=>e.cls).length} from class`:''}</span><div class="bar"><i style="width:${Math.round(n/t.ex.length*100)}%"></i></div></a>`;}).join('')}
      ${RD.map((r,k)=>`<a class="tile" href="#a12-${l.id}-text${k}"><span class="ic">📖</span><b>${esc(r.mine?r.title:r.title.replace(/\s*\(.*\)$/,''))}</b><span>${r.mine?'✍ My text'+(r.page?' · '+esc(r.page):''):r.cls?'📘 From class · '+esc(r.cls):'Read &amp; listen · questions'}</span></a>`).join('')}
      <a class="tile addtext" href="#read-new-${l.id}"><span class="ic">➕</span><b>Add a book text to this lesson</b><span>Paste the text from your book; it appears here, in this lesson.</span></a>
      <a class="tile" href="#a12-${l.id}-karten"><span class="ic">🃏</span><b>Karteikarten</b><span>${l.cards.length} cards from this lesson</span></a>
      <a class="tile" href="#a12-${l.id}-mix"><span class="ic">★</span><b>Lesson review</b><span>Mixed questions from all topics</span></a></div>
    <section class="panel hw"><h2>📝 Homework</h2><ul>${l.homework.map(h=>`<li>${h}</li>`).join('')}</ul></section>
    <div class="grid2l">
      <section class="panel"><h2>From the teacher</h2><ul>${l.info.map(h=>`<li>${h}</li>`).join('')}</ul></section>
      <section class="panel"><h2>🎧 In the recording</h2><table class="tstamps">${l.audio.map(([t,x])=>`<tr><td>${t}</td><td>${x}</td></tr>`).join('')}</table></section></div>
    <section class="panel"><h2>Mistakes heard in class</h2><div class="fixlist">${l.mistakes.map(([w,r])=>`<div><s>${esc(w)}</s><b class="ok">${esc(r)}</b></div>`).join('')}</div></section>`;
  }else if(tp){
    main=`<div class="pagehead">${crumbs('Topic '+tp.id.toUpperCase())}<h1>${tp.title}</h1><p>${esc(tp.sub)}</p>
      <div class="row-btns"><a class="btn sm ghost" href="javascript:void 0" id="toEx">↓ Go to exercises (${tp.ex.length})</a></div></div>${novoice()}
      <div class="learn" style="display:flex;flex-direction:column;gap:16px">${tp.learn}</div>
      <div class="pagehead" id="exs" style="margin-top:10px"><h2>Übungen · ${tp.title}</h2><p class="muted" style="margin:2px 0 6px">${tp.ex.filter(e=>e.cls).length} exercises from class (📘, first) + ${tp.ex.filter(e=>!e.cls).length} new ones.</p><div class="row-btns"><button class="btn sm ghost" id="openAll">Show all answers</button><button class="btn sm ghost" id="closeAll">Hide all answers</button>${tp.ex.some(e=>e.cls)?`<button class="btn sm ghost clsf" id="clsOnly">📘 Only exercises from class</button>`:''}</div></div>
      <div class="exlist">${tp.ex.map(e=>exCard('a12-'+l.id,e)).join('')}</div>`;
  }else if(sub==='mix'){
    main=`<div class="pagehead">${crumbs('Lesson review')}<h1>Lesson review</h1><p>Everything from Lektion ${+l.id} mixed. Choose, then press Check.</p></div><div class="exlist">${l.mix.map(e=>exCard('a12-'+l.id,e)).join('')}</div>`;
  }else if(sub==='karten'){
    main=`<div class="pagehead">${crumbs('Karteikarten')}<h1>Karteikarten · Lektion ${+l.id}</h1><p>Only this lesson's cards. Progress syncs with your account.</p></div><div id="deck"></div>`;
  }else if(/^text\d+$/.test(sub)&&RD[+sub.slice(4)]){
    main=`<div id="tb"></div>`;
  }else return go('a12-'+l.id);
  app.innerHTML=`<div class="split">${side}<div class="lessonmain" style="display:flex;flex-direction:column;gap:14px;min-width:0">${main}${pager}</div></div>`;
  if(tp){sayWire($('.learn'));$('#toEx').onclick=()=>$('#exs').scrollIntoView({behavior:'smooth'});}
  if(tp||sub==='mix'){wireCards();clsFilter();const oa=$('#openAll');if(oa){oa.onclick=()=>$$('.excard').forEach(c=>openCard(c,true));$('#closeAll').onclick=()=>$$('.excard').forEach(c=>c.classList.remove('open'));}}
  if(sub==='karten')miniDeck($('#deck'),l.cards,'a12-'+l.id+'-c');
  if(/^text\d+$/.test(sub)){const r=RD[+sub.slice(4)];textBlock(r,$('#tb'),`<div class="pagehead">${crumbs('Lesen & Hören')}<h1>${esc(r.mine?r.title:r.title.replace(/\s*\(.*\)$/,''))}</h1>${r.mine?`<div class="row-btns"><span class="mytag">✍ My text${r.page?' · '+esc(r.page):''}</span><a class="btn sm ghost" href="#read-edit-${r.mine}">✎ Edit text</a></div>`:''}<p>Listen first without reading, then read along, then answer.</p>${r.cls?`<div class="clstag">📘 Im Unterricht · ${esc(r.cls)} — retold in simple words; the original is in your book.</div>`:''}</div>`,'');}
}
const a12Ex=l=>[...l.topics.flatMap(t=>t.ex),...l.mix].map(e=>({id:'a12-'+l.id+'-'+e.n}));
function miniDeck(box,C,pre){
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  let q=shuffle(C.map((c,i)=>i).filter(i=>!ST.known[pre+i])),fl=false;
  box.innerHTML=`<div class="tile" style="padding:8px 14px;cursor:default"><div class="bar" style="margin:0"><i id="fcbar"></i></div><span id="fcstat" style="font:500 .8rem var(--mono)"></span></div>
  <div class="fc" id="fc"><span class="cat" id="fcat"></span><div class="front" id="ffront"></div><div class="back"><div class="a" id="fans"></div><div class="t" id="ftip"></div><button class="btn sm ghost" id="fsay" style="margin-top:10px">🔊 Hear the answer</button></div><div class="hintline">tap to show the answer</div></div>
  <div class="fcbtns" id="fcb"></div><div class="row-btns" style="justify-content:center"><button class="ghostbtn" id="fcreset">Start the deck again</button></div>`;
  const draw=()=>{const k=C.filter((c,i)=>ST.known[pre+i]).length;$('#fcbar').style.width=(k/C.length*100)+'%';$('#fcstat').textContent=k+' / '+C.length+' known · '+q.length+' left';fl=false;$('#fc').classList.remove('flipped');
    if(!q.length){$('#ffront').textContent='Deck done ✓';$('#fcat').textContent='';$('#fcb').innerHTML='';return;}
    const c=C[q[0]];$('#fcat').textContent=c[0];$('#ffront').innerHTML=c[1];$('#fans').innerHTML=c[2];$('#ftip').innerHTML=c[3]||'';$('#fcb').innerHTML='<button class="show" id="fshow">Show answer</button>';$('#fshow').onclick=flip;};
  const flip=()=>{if(fl||!q.length)return;fl=true;$('#fc').classList.add('flipped');$('#fcb').innerHTML='<button class="again" id="fag">✗ Again</button><button class="know" id="fkn">✓ I knew it</button>';
    $('#fag').onclick=()=>{const i=q.shift();q.splice(Math.min(q.length,3+Math.floor(Math.random()*3)),0,i);draw();};
    $('#fkn').onclick=()=>{const i=q.shift();ST.known[pre+i]=1;save();draw();};};
  $('#fc').onclick=e=>{if(e.target.id==='fsay')return;flip();};
  $('#fsay').onclick=()=>say(strip($('#fans').innerHTML),$('#fans'));
  $('#fcreset').onclick=()=>{C.forEach((c,i)=>delete ST.known[pre+i]);save();q=shuffle(C.map((c,i)=>i));draw();};
  draw();
}


/* ---------- QUIZ · smart practice + progress map ---------- */
const QZD=window.QUIZ||{skills:[],q:[],tags:{}};
const SK={};QZD.skills.forEach(s=>SK[s.id]=s);
const DAY=864e5,BOXDAYS=[0,1,3,7,16];
let QB=null;
function bank(){
  if(QB)return QB;
  const old=mcqPool(EXALL).map(p=>{const id='p'+p.n+'-'+p.qi,sk=QZD.tags[id];if(!sk)return null;
    const o=[p.opts[p.k],...p.opts.filter((x,j)=>j!==p.k)];return {id,sk,d:1,q:p.stem.replace(/_{3,}/g,'___'),o,x:p.why,old:1};}).filter(Boolean);
  QB=[...QZD.q,...old].filter(q=>SK[q.sk]);return QB;
}
const skOK=s=>s&&lvOK(s.lvl);
const bankLv=()=>bank().filter(q=>skOK(SK[q.sk]));
const qrec=id=>(ST.qs||{})[id];
const isDue=r=>r&&Date.now()-r.t>=BOXDAYS[r.b||0]*DAY;
function skStat(sk){
  const qs=bank().filter(q=>q.sk===sk);let n=0,c=0,wrong=0,last=0,m=0,seen=0;
  qs.forEach(q=>{const r=qrec(q.id);if(!r)return;seen++;n+=r.n;c+=r.c;if(r.l===0)wrong++;last=Math.max(last,r.t);m+=(r.b||0)/4;});
  const mastery=qs.length?m/qs.length:0,acc=n?c/n:0,days=last?(Date.now()-last)/DAY:null;
  let st='new';if(n){if(acc<.6&&wrong)st='weak';else if(mastery<.5)st='prog';else if(mastery<.8)st='good';else st='strong';}
  return {total:qs.length,seen,n,c,wrong,last,mastery,acc,days,st};
}
const STLABEL={new:'Not started',weak:'Weak',prog:'In progress',good:'Good',strong:'Strong'};
function skScore(s,x){
  const latest=s.lvl==='A1.2'&&s.route.startsWith('a12-'+(A12L.length?A12L[A12L.length-1].id:''))?.6:0;
  if(!x.n)return s.imp+.2+latest;
  return s.imp*((1-x.mastery)*.8+(1-x.acc)*1.2)+(x.mastery>=.5?s.imp*Math.min((x.days||0)/14,1)*.6:0)+latest*.5;
}
function skReason(s,x){
  if(!x.n)return `Not started yet${s.imp===3?' · very important for the exam':''}${s.lvl==='A1.2'?' · from your latest lesson':''}`;
  const r=[];if(x.wrong)r.push(`${x.wrong} question${x.wrong>1?'s':''} wrong last time`);
  r.push(`${x.c} of ${x.n} answers correct`);
  if(x.days>=7&&x.mastery>=.5)r.push(`not practised for ${Math.round(x.days)} days`);
  return r.join(' · ');
}
function recs(k=3){return QZD.skills.filter(skOK).map(s=>{const x=skStat(s.id);return {s,x,score:skScore(s,x)};}).sort((a,b)=>b.score-a.score).slice(0,k);}
function skillTopic(s){if(s.route.startsWith('learn-'))return s.route.slice(6,8);const m=s.route.match(/^a12-(\d+)-(\w+)/);if(m){const l=A12L.find(x=>x.id===m[1]);const tp=l&&l.topics.find(t=>t.id===m[2]);return tp&&tp.home;}return null;}
function readHref(s){
  if(s.route.startsWith('a12-')&&LV!=='A1.1'){const t=TOP.find(t=>t.sections.some(x=>x.src==='#'+s.route));if(t)return '#learn-'+t.num+'-'+t.sections.findIndex(x=>x.src==='#'+s.route);}
  return '#'+s.route+(s.sec!=null?'-'+s.sec:'');}
const stars=n=>'★'.repeat(n)+'<span style="opacity:.25">'+'★'.repeat(3-n)+'</span>';
const qN=()=>{let n=20;try{n=+sessionStorage.getItem('md-qn')||20;}catch(e){}return n;};

function pickSmart(N){
  const score={};QZD.skills.forEach(s=>score[s.id]=skScore(s,skStat(s.id)));
  const pool=bankLv().map(q=>{const r=qrec(q.id),s=SK[q.sk];let w;
    if(!r)w=1+s.imp*.7;else if(r.l===0)w=6;else if(isDue(r))w=3+(4-(r.b||0))*.5;else w=.15;
    return {q,w:w*(1+score[q.sk]/5)};});
  return weighted(pool,N,Math.max(3,Math.ceil(N/6)));
}
function weighted(pool,N,cap){
  const out=[],per={};pool=pool.slice();
  while(out.length<N&&pool.length){let tot=pool.reduce((a,p)=>a+p.w,0),r=Math.random()*tot,i=0;
    for(;i<pool.length;i++){r-=pool[i].w;if(r<=0)break;}i=Math.min(i,pool.length-1);
    const p=pool.splice(i,1)[0];if((per[p.q.sk]||0)>=cap)continue;per[p.q.sk]=(per[p.q.sk]||0)+1;out.push(p.q);}
  return out;
}
function pickMode(mode,arg,N){
  const B=bank();
  if(mode==='smart')return pickSmart(N);
  if(mode==='mistakes')return bankLv().filter(q=>{const r=qrec(q.id);return r&&r.l===0;}).sort((a,b)=>qrec(b.id).t-qrec(a.id).t).slice(0,N).sort(()=>Math.random()-.5);
  if(mode==='list')return arg.split('.').map(id=>B.find(q=>q.id===id)).filter(Boolean);
  if(mode==='skill'){const pool=B.filter(q=>q.sk===arg).map(q=>{const r=qrec(q.id);return {q,w:!r?3:r.l===0?5:isDue(r)?3:1};});return weighted(pool,N,N);}
  const pool=B.filter(q=>arg==='all'?skOK(SK[q.sk]):SK[q.sk].lvl===arg).map(q=>({q,w:1}));return weighted(pool,N,Math.max(3,Math.ceil(N/5)));
}
/* question types: the same question can come as choose / write / listen / build-the-sentence */
const hasVoice=()=>!!(synth&&voices.length);
const VLABEL={mc:'Choose the answer',type:'✎ Write the missing part',listen:'🔊 Listen and choose what you heard',listentype:'🔊 Listen and write the missing word',order:'🧩 Put the words in order'};
function variantOf(q,mode){
  const gaps=(q.q.match(/___/g)||[]).length;
  if(q.t)return gaps===1&&hasVoice()&&Math.random()<.35?'listentype':'type';
  const a=q.o[0],one=gaps===1&&!/[…–]/.test(a);
  const full=one?fillStem(q,a):'';const wc=full?full.split(/\s+/).length:0;
  const r=Math.random();
  if(one&&a.length<=24&&r<.22)return 'type';
  if(one&&hasVoice()&&wc>=2&&r<.40)return 'listen';
  if(one&&wc>=4&&wc<=10&&r<.56)return 'order';
  return 'mc';
}
const fullOf=q=>q.o?fillStem(q,q.o[0]):fillStem(q,q.t[0]);
/* session lives in sessionStorage so "Full explanation" → back works */
const QK='md-quiz';
const getS=()=>{try{return JSON.parse(sessionStorage.getItem(QK)||'null');}catch(e){return null;}};
const putS=s=>{try{sessionStorage.setItem(QK,JSON.stringify(s));}catch(e){}window.__qz=s;};
const sess=()=>getS()||window.__qz||null;
function startQuiz(mode,arg,N){
  const qs=pickMode(mode,arg,N||qN());
  if(!qs.length){alertBox(mode==='mistakes'?'No mistakes saved yet. Do a Smart Quiz first.':'No questions here yet.');return;}
  const vars=qs.map(q=>variantOf(q,mode));
  const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
  putS({mode,arg,ids:qs.map(q=>q.id),vars,ord:qs.map(q=>q.o?shuffle([0,1,2,3]):null),
    ws:qs.map((q,k)=>vars[k]==='order'?(()=>{const w=fullOf(q).split(/\s+/);let x;do{x=shuffle(w);}while(w.length>2&&x.join(' ')===w.join(' '));return x;})():null),i:0,ans:[],t:Date.now()});
  setBack(null);location.hash='#quiz-run';if(location.hash==='#quiz-run')route();
}
function alertBox(t){const b=$('#qzmsg');if(b){b.textContent=t;b.hidden=false;}}
function setBack(v){try{v?sessionStorage.setItem('md-back',JSON.stringify(v)):sessionStorage.removeItem('md-back');}catch(e){}}
function backBar(){let v=null;try{v=JSON.parse(sessionStorage.getItem('md-back')||'null');}catch(e){}
  const old=$('#backbar');if(old)old.remove();
  const s0=sess();if(!v||!s0||s0.i>=s0.ids.length||!/^#(learn|a12)/.test(location.hash))return;
  const b=document.createElement('a');b.id='backbar';b.className='backbar';b.href=v.href;b.innerHTML=`← ${esc(v.label)}`;document.body.appendChild(b);}
const norm=s=>String(s).toLowerCase().replace(/ß/g,'ss').replace(/[.!?,;:"„“]/g,'').replace(/\s+/g,' ').trim();
function fillStem(q,ansText){let parts=ansText.split(/\s*…\s*/).filter(x=>x&&x!=='–');let i=0;
  return q.q.replace(/\s*\([^)]*\)\s*$/,'').replace(/___/g,()=>parts[i++]||'').replace(/\s+/g,' ').trim();}

function quiz(a){
  if(a[0]==='run')return quizRun();
  const all=QZD.skills.filter(skOK),B=bankLv();
  const tot=Object.values(ST.qs||{}),ans=tot.reduce((x,r)=>x+r.n,0),cor=tot.reduce((x,r)=>x+r.c,0);
  const stats=all.map(s=>({s,x:skStat(s.id)}));
  const mist=B.filter(q=>{const r=qrec(q.id);return r&&r.l===0;}).length;
  const strongN=stats.filter(o=>o.x.st==='strong'||o.x.st==='good').length;
  const lvl=a[0]==='A1.1'||a[0]==='A1.2'?a[0]:'all';
  const groups=[...new Set(all.map(s=>s.group))];const N=qN();
  app.innerHTML=`<div class="pagehead"><span class="crumbs">Quiz</span><h1>Quiz · Fortschritt</h1><p>${B.length} questions on ${all.length} skills${LV==='A1.1'?' (A1.1 only)':''}. Questions come in different forms: choose, write, listen, or build the sentence. The site remembers every answer and shows you what to review.</p>
    <div class="qstats"><div><b>${ans}</b><span>answers</span></div><div><b>${ans?Math.round(cor/ans*100):0}%</b><span>correct</span></div><div><b>${strongN}/${all.length}</b><span>skills good or strong</span></div><div><b>${mist}</b><span>mistakes to fix</span></div></div></div>
  <section class="panel smart"><h2>🎯 Start a quiz</h2>
    <div class="qstep"><span class="qsl">1 · How many questions?</span><div class="seg" id="qnum">${[10,20,30].map(n=>`<a href="javascript:void 0" data-n="${n}" class="${n===N?'on':''}">${n}</a>`).join('')}</div></div>
    <div class="qstep"><span class="qsl">2 · What to practise?</span>
      <div class="qmodes"><button class="btn" data-mode="smart">🎯 Smart Quiz<small>your mistakes, what's due, important topics you haven't tried</small></button>
      <button class="btn ghost" data-mode="mistakes" ${mist?'':'disabled'}>❌ Only my mistakes (${mist})</button>
      ${LV==='A1.1'?'<button class="btn ghost" data-mode="random" data-arg="A1.1">🎲 Random A1.1</button>':`<button class="btn ghost" data-mode="random" data-arg="all">🎲 Random · everything</button><button class="btn ghost" data-mode="random" data-arg="A1.1">🎲 Random A1.1</button>${A12L.length?'<button class="btn ghost" data-mode="random" data-arg="A1.2">🎲 Random A1.2</button>':''}`}</div></div>
    <p class="muted" id="qzmsg" hidden></p></section>
  <section class="panel"><h2>📌 Review this now</h2><p class="muted" style="margin:2px 0 10px">Chosen from your mistakes, how important each skill is for the exam, and how long ago you practised it.</p>
    <div class="recs">${recs(3).map(({s,x})=>`<div class="rec"><span class="stchip st-${x.st}">${STLABEL[x.st]}</span><b>${esc(s.label)}</b><span class="muted">${s.lvl} · importance ${stars(s.imp)}</span><span>${skReason(s,x)}</span><div class="row-btns"><a class="btn sm ghost" href="${readHref(s)}">📖 Read</a><button class="btn sm" data-sk="${s.id}">✎ Practise</button></div></div>`).join('')}</div></section>
  <section class="panel"><div class="maphead"><h2>🗺 My skills</h2>${LV==='A1.1'?'':`<div class="seg">${['all','A1.1','A1.2'].filter(l=>l!=='A1.2'||A12L.length).map(l=>`<a href="#quiz${l==='all'?'':'-'+l}" class="${l===lvl?'on':''}">${l==='all'?'All':l}</a>`).join('')}</div>`}</div>
    ${groups.filter(g=>all.some(s=>s.group===g&&(lvl==='all'||s.lvl===lvl))).map(g=>`<h3 class="grp">${esc(g)}</h3>${stats.filter(o=>o.s.group===g&&(lvl==='all'||o.s.lvl===lvl)).map(({s,x})=>`<div class="skrow"><div class="skname"><b>${esc(s.label)}</b><span class="muted">${stars(s.imp)} · ${x.n?`${x.c}/${x.n} correct · seen ${x.seen}/${x.total}`:`${x.total} questions`}${x.days!=null?` · ${x.days<1?'today':Math.round(x.days)+' d ago'}`:''}</span></div><span class="stchip st-${x.st}">${STLABEL[x.st]}</span><div class="bar sk"><i style="width:${Math.round(x.mastery*100)}%"></i></div><div class="skbtn"><a class="btn sm ghost" href="${readHref(s)}" title="Read the explanation">📖</a><button class="btn sm" data-sk="${s.id}" title="Practise this skill">✎</button></div></div>`).join('')}`).join('')}
    <p class="muted" style="margin-top:10px;font-size:.85rem">Mastery rises each time you answer a question right (and drops when you get it wrong). Right answers come back later and later: after 1, 3, 7 and 16 days.</p></section>`;
  $$('#qnum a').forEach(b=>b.onclick=()=>{try{sessionStorage.setItem('md-qn',b.dataset.n);}catch(e){}$$('#qnum a').forEach(x=>x.classList.toggle('on',x===b));});
  $$('[data-mode]').forEach(b=>b.onclick=()=>startQuiz(b.dataset.mode,b.dataset.arg||'',qN()));
  $$('[data-sk]').forEach(b=>b.onclick=()=>startQuiz('skill',b.dataset.sk,Math.min(qN(),15)));
}
function quizRun(){
  const s=sess();if(!s)return go('quiz');
  if(!s.vars){s.vars=s.ids.map(()=>'mc');}
  const B=bank(),qs=s.ids.map(id=>B.find(q=>q.id===id)).filter(Boolean);
  if(s.i>=qs.length)return quizEnd(s,qs);
  const q=qs[s.i],sk=SK[q.sk],V=s.vars[s.i]||'mc',done=s.ans[s.i];
  const full=fullOf(q),correctText=q.o?q.o[0]:q.t[0];
  const answered=s.ans.filter(Boolean).length;
  const stemHTML=(fill)=>esc(q.q).replace(/___/g,()=>fill?`<span class="qfill">${esc(correctText)}</span>`:'<span class="qgap">&nbsp;</span>');
  let body='';
  if(V==='mc'||V==='listen'){
    const opts=s.ord[s.i].map(k=>({k,t:V==='listen'?fillStem(q,q.o[k]):q.o[k]}));
    body=(V==='listen'?`<div class="qlisten"><button class="btn" id="qplay">🔊 Play</button><button class="btn ghost sm" id="qslow">🐢 Slow</button></div>`:'')+
      (done?`<div class="qopts">${opts.map((o,j)=>`<div class="qopt ${o.k===0?'right':String(o.k)===String(done.given)?'wrong':''}"><span>${j+1}</span><em>${esc(o.t)}</em></div>`).join('')}</div>`
           :`<div class="qopts">${opts.map((o,j)=>`<button class="qopt" data-k="${o.k}"><span>${j+1}</span>${esc(o.t)}</button>`).join('')}</div>`);
  }else if(V==='type'||V==='listentype'){
    body=(V==='listentype'?`<div class="qlisten"><button class="btn" id="qplay">🔊 Play</button><button class="btn ghost sm" id="qslow">🐢 Slow</button></div>`:'')+
      `<div class="qtype"><input id="qin" type="text" autocomplete="off" spellcheck="false" placeholder="Type your answer" ${done?`disabled value="${esc(done.given||'')}" class="${done.ok?'right':'wrong'}"`:''}>${done?'':'<button class="btn" id="qchk">Check</button>'}</div>`;
  }else if(V==='order'){
    const ws=s.ws[s.i]||full.split(/\s+/);
    body=done?`<div class="qbuilt ${done.ok?'right':'wrong'}">${esc(done.given||'')}</div>`
      :`<div class="qbuilt" id="qbuilt"><span class="muted">Tap the words in the right order…</span></div><div class="qwords" id="qwords">${ws.map((w,j)=>`<button class="qw" data-j="${j}">${esc(w)}</button>`).join('')}</div><div class="row-btns"><button class="btn ghost sm" id="qundo">↺ Start again</button><button class="btn" id="qchk">Check</button></div>`;
  }
  const showStem=V!=='listen'&&V!=='order'||done;
  app.innerHTML=`<div class="qtop"><a href="#quiz" class="muted">✕ End</a><button class="qnav" id="qprev" ${s.i?'':'disabled'} title="Previous">←</button><div class="bar" style="flex:1;margin:0"><i style="width:${Math.round(answered/qs.length*100)}%"></i></div><b style="font:600 .85rem var(--mono)">${s.i+1} / ${qs.length}</b><button class="qnav" id="qnext2" title="Next">→</button></div>
  <section class="panel qcard"><div class="qmeta"><span>${esc(sk.label)}</span><span>${sk.lvl}</span><span>${'●'.repeat(q.d)}${'○'.repeat(3-q.d)}</span></div>
    <p class="qhow">${VLABEL[V]}</p>
    ${showStem?`<p class="qstem">${V==='order'&&done?esc(full):stemHTML(!!done)}</p>`:''}
    ${body}
    <div id="qfb"></div>
    <div class="qnavrow"><button class="btn ghost" id="qback" ${s.i?'':'disabled'}>← Previous</button><button class="btn ${done?'':'ghost'}" id="qfwd">${s.i+1<qs.length?(done?'Next →':'Skip →'):'Finish ✓'}</button></div></section>`;
  setTimeout(()=>{try{applyNotes();}catch(e){}},0);
  const go2=d=>{s.i=Math.max(0,s.i+d);putS(s);quizRun();window.scrollTo(0,0);};
  const play=slow=>{if(slow){const old=rate;rate=.6;say(full,$('#qplay'));rate=old;}else say(full,$('#qplay'));};
  if($('#qplay')){$('#qplay').onclick=()=>play();$('#qslow').onclick=()=>play(1);if(!done)setTimeout(()=>play(),250);}
  const finish=(ok,given)=>{
    if(s.ans[s.i])return;s.ans[s.i]={id:q.id,ok,given};putS(s);
    ST.qs=ST.qs||{};const r=ST.qs[q.id]||{b:0,n:0,c:0};r.n++;if(ok){r.c++;r.b=Math.min(4,(r.b||0)+1);}else r.b=0;r.l=ok?1:0;r.t=Date.now();ST.qs[q.id]=r;save();
    quizRun();
  };
  if(done){
    $('#qfb').innerHTML=`<div class="qfb ${done.ok?'ok':'no'}"><div><b>${done.ok?'✓ Richtig!':'✗ Not quite.'}</b>${done.ok?'':` Correct: <b class="qans">${esc(V==='order'||V==='listen'?full:correctText)}</b>`}</div>
      ${V!=='mc'?`<p class="qfull">${esc(full)}</p>`:''}${q.x?`<p>${esc(q.x)}</p>`:''}
      <div class="row-btns"><button class="btn sm ghost" id="qsay">🔊 Hear it</button><a class="btn sm ghost" id="qread" href="${readHref(sk)}">📖 Full explanation</a></div></div>`;
    $('#qsay').onclick=()=>say(full,$('#qsay'));
    $('#qread').onclick=()=>setBack({href:'#quiz-run',label:`Back to the quiz · question ${s.i+1} of ${qs.length}`});
  }else if(V==='mc'||V==='listen')$$('.qopt').forEach(b=>b.onclick=()=>finish(b.dataset.k==='0',b.dataset.k));
  else if(V==='type'||V==='listentype'){const acc=q.t||[q.o[0]];const chk=()=>{const v=$('#qin').value;if(!v.trim())return;finish(acc.some(t=>norm(t)===norm(v)),v);};$('#qchk').onclick=chk;$('#qin').onkeydown=e=>{if(e.key==='Enter')chk();};setTimeout(()=>{const i=$('#qin');if(i)i.focus({preventScroll:true});},50);}
  else if(V==='order'){const built=[];const draw=()=>{$('#qbuilt').innerHTML=built.length?built.map(j=>`<span class="qb">${esc(s.ws[s.i][j])}</span>`).join(' '):'<span class="muted">Tap the words in the right order…</span>';$$('.qw').forEach(b=>b.disabled=built.includes(+b.dataset.j));};
    $$('.qw').forEach(b=>b.onclick=()=>{built.push(+b.dataset.j);draw();});$('#qundo').onclick=()=>{built.length=0;draw();};
    $('#qchk').onclick=()=>{if(built.length<s.ws[s.i].length)return;const g=built.map(j=>s.ws[s.i][j]).join(' ');finish(norm(g)===norm(full),g);};}
  $('#qprev').onclick=$('#qback').onclick=()=>go2(-1);
  $('#qnext2').onclick=$('#qfwd').onclick=()=>go2(1);
  document.onkeydown=e=>{if(!location.hash.startsWith('#quiz-run'))return;if(e.target.tagName==='INPUT'&&!s.ans[s.i])return;
    if(!s.ans[s.i]&&(V==='mc'||V==='listen')&&/^[1-4]$/.test(e.key)){const b=$$('.qopt')[+e.key-1];if(b&&b.click)b.click();}
    else if(e.key==='ArrowLeft'&&s.i>0)go2(-1);
    else if((e.key==='ArrowRight'||(e.key==='Enter'&&s.ans[s.i]))){e.preventDefault();go2(1);}};
}
function quizEnd(s,qs){
  setBack(null);
  const ok=s.ans.filter(a=>a&&a.ok).length,skipped=qs.filter((q,i)=>!s.ans[i]).length,pct=Math.round(ok/qs.length*100);
  const by={};qs.forEach((q,i)=>{const o=by[q.sk]=by[q.sk]||{n:0,c:0};o.n++;if(s.ans[i]&&s.ans[i].ok)o.c++;});
  const wrong=qs.filter((q,i)=>s.ans[i]&&!s.ans[i].ok);
  app.innerHTML=`<div class="pagehead"><span class="crumbs"><a href="#quiz">Quiz</a> / Result</span><h1>${pct>=80?'Sehr gut! ':pct>=60?'Gut! ':''}${ok} / ${qs.length}</h1><p>${pct}% correct${skipped?` · ${skipped} skipped`:''}.${wrong.length?' Your mistakes are saved and will come back in the next Smart Quiz.':''}</p>
    <div class="row-btns">${wrong.length?`<button class="btn" id="again">Practise these ${wrong.length} mistakes now</button>`:''}<button class="btn ghost" id="review">← Go through the questions again</button><button class="btn ${wrong.length?'ghost':''}" id="newq">New Smart Quiz</button><a class="btn ghost" href="#quiz">Quiz home</a></div></div>
  <section class="panel"><h2>By skill</h2>${Object.entries(by).sort((a,b)=>a[1].c/a[1].n-b[1].c/b[1].n).map(([k,o])=>`<div class="skrow"><div class="skname"><b>${esc(SK[k].label)}</b><span class="muted">${o.c} / ${o.n} in this quiz</span></div><span class="stchip st-${o.c===o.n?'strong':o.c/o.n>=.5?'prog':'weak'}">${o.c===o.n?'All right':o.c/o.n>=.5?'Some mistakes':'Review'}</span><div class="bar sk"><i style="width:${Math.round(o.c/o.n*100)}%"></i></div><div class="skbtn"><a class="btn sm ghost" href="${readHref(SK[k])}">📖</a><button class="btn sm" data-sk="${k}">✎</button></div></div>`).join('')}</section>
  ${wrong.length?`<section class="panel"><h2>Your mistakes</h2><div class="mistl">${wrong.map(q=>{const i=qs.indexOf(q),a=s.ans[i],V=(s.vars||[])[i]||'mc';const g=a?(q.o&&(V==='mc'||V==='listen')?(V==='listen'?fillStem(q,q.o[+a.given]):q.o[+a.given]):a.given):'—';return `<div class="mist"><p>${esc(fullOf(q))}</p><span><s>${esc(g||'—')}</s> → <b class="ok">${esc(q.o?q.o[0]:q.t[0])}</b></span><span class="muted">${esc(q.x||'')}</span><a href="${readHref(SK[q.sk])}">📖 ${esc(SK[q.sk].label)}</a></div>`;}).join('')}</div></section>`:''}`;
  const ag=$('#again');if(ag)ag.onclick=()=>startQuiz('list',wrong.map(q=>q.id).join('.'),wrong.length);
  $('#review').onclick=()=>{s.i=0;putS(s);quizRun();};
  $('#newq').onclick=()=>startQuiz('smart','',qN());
  $$('[data-sk]').forEach(b=>b.onclick=()=>startQuiz('skill',b.dataset.sk,Math.min(qN(),15)));
}

/* ---------- NOTES: select text anywhere → 📝 Note; pinned in place; list in #notes ---------- */
const notesAll=()=>Object.values(ST.notes||{}).filter(n=>!n.del);
function pageCtx(){
  const h=location.hash||'#home';
  if(h.startsWith('#quiz-run')){const s=sess();const q=s&&bank().find(x=>x.id===s.ids[s.i]);if(q)return {route:'#quiz-run',qid:q.id,label:'Quiz · '+SK[q.sk].label+': '+q.q};}
  const h1=$('#app h1'),cr=$('#app .crumbs');
  return {route:h,label:((cr?cr.textContent.replace(/\s+/g,' ').trim()+' · ':'')+(h1?h1.textContent.trim():'Home')).slice(0,140)};
}
function noteEditor(n){
  const isNew=!n.id;const ctx=isNew?(n._ctx||pageCtx()):null;
  const m=document.createElement('div');m.className='nmodal';
  m.innerHTML=`<div class="nbox"><b>${isNew?'📝 New note':'✎ Edit note'}</b>${n.quote?`<blockquote>${esc(n.quote)}</blockquote>`:''}
    <textarea id="ntext" rows="5" placeholder="Write your note…">${esc(n.text||'')}</textarea>
    <div class="row-btns"><button class="btn" id="nsave">Save</button><button class="btn ghost" id="ncancel">Cancel</button>${isNew?'':'<button class="btn ghost danger" id="ndel">Delete</button>'}</div></div>`;
  document.body.appendChild(m);const ta=$('#ntext',m);setTimeout(()=>ta.focus(),30);
  const close=()=>m.remove();
  m.onclick=e=>{if(e.target===m)close();};$('#ncancel',m).onclick=close;
  $('#nsave',m).onclick=()=>{const text=ta.value.trim();if(!text){ta.focus();return;}
    ST.notes=ST.notes||{};const now=Date.now();
    if(isNew){const id='n'+now.toString(36)+Math.random().toString(36).slice(2,6);ST.notes[id]={id,quote:n.quote,occ:n.occ||0,text,t:now,u:now,...ctx};}
    else Object.assign(ST.notes[n.id],{text,u:now});
    save();close();try{document.getSelection().removeAllRanges();}catch(e){}applyNotes();if(location.hash.startsWith('#notes'))route();};
  const d=$('#ndel',m);if(d)d.onclick=()=>{delNote(n.id);close();};
}
function delNote(id){if(!ST.notes||!ST.notes[id])return;ST.notes[id]={id,del:true,u:Date.now()};save();applyNotes();if(location.hash.startsWith('#notes'))route();}
function textIndex(){
  const nodes=[];const w=document.createTreeWalker(app,NodeFilter.SHOW_TEXT,{acceptNode:t=>t.parentElement.closest('script,style,textarea,.npin,.qtop')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  let txt='',map=[],tn;
  while(tn=w.nextNode()){const v=tn.nodeValue;for(let i=0;i<v.length;i++){const ch=/\s/.test(v[i])?' ':v[i];if(ch===' '&&txt.endsWith(' '))continue;txt+=ch;map.push([tn,i]);}nodes.push(tn);}
  return {txt,map,nodes};
}
/* which occurrence of the quote the user selected (so repeated words mark the right place) */
function occOf(range,quote){
  try{const {txt,map}=textIndex();const q=quote.replace(/\s+/g,' ').trim();
    let pos=map.findIndex(([n,i])=>n===range.startContainer&&i>=range.startOffset);
    if(pos<0){const el=range.startContainer.nodeType===1?range.startContainer.childNodes[range.startOffset]||range.startContainer:range.startContainer;pos=map.findIndex(([n])=>el.contains?el.contains(n):n===el);}
    let k=0,at=txt.indexOf(q);while(at>=0&&at<pos-1){k++;at=txt.indexOf(q,at+1);}return k;}catch(e){return 0;}
}
function wrapQuote(n,cls){
  const {txt,map,nodes}=textIndex();const q=n.quote.replace(/\s+/g,' ').trim();
  let at=-1,from=0;for(let k=0;k<=(n.occ||0);k++){const x=txt.indexOf(q,from);if(x<0)break;at=x;from=x+1;}
  if(at<0)at=txt.toLowerCase().indexOf(q.toLowerCase());
  if(at<0)return null;
  const start=map[at],end=map[at+q.length-1];if(!start||!end)return null;
  const pieces=[];let on=false;for(const t of nodes){if(t===start[0])on=true;if(on)pieces.push(t);if(t===end[0])break;}
  let last=null;
  pieces.forEach(t=>{const a=t===start[0]?start[1]:0,b=t===end[0]?end[1]+1:t.nodeValue.length;if(b<=a||!t.nodeValue.slice(a,b).trim()&&pieces.length>1)return;
    const r=document.createRange();r.setStart(t,a);r.setEnd(t,b);const mk=document.createElement('mark');mk.className=cls;mk.dataset.nid=n.id;try{r.surroundContents(mk);last=mk;}catch(e){}});
  return last;
}
function applyNotes(){
  $$('.npop').forEach(x=>x.remove());
  const ctx=pageCtx();
  const mine=notesAll().filter(n=>n.route===ctx.route&&(!n.qid||n.qid===ctx.qid)).sort((a,b)=>a.t-b.t);
  if(!mine.length)return;
  mine.filter(n=>n.kind==='hl'&&!$(`mark[data-nid="${n.id}"]`)).forEach(n=>wrapQuote(n,`hmark ${n.style==='ul'?'ul':'hl'}-${n.color||'y'}`));
  mine.filter(n=>n.kind!=='hl'&&!$(`[data-nid="${n.id}"]`,app)).forEach(n=>{const last=wrapQuote(n,'nmark');
    if(!last){orphanPin(n);return;}
    const pin=document.createElement('button');pin.className='npin';pin.dataset.nid=n.id;pin.title='Your note';pin.textContent='📝';last.after(pin);});
  let j=null;try{j=sessionStorage.getItem('md-jumpnote');}catch(e){}
  if(j){try{sessionStorage.removeItem('md-jumpnote');}catch(e){}const mk=$(`[data-nid="${j}"]`);
    if(mk)setTimeout(()=>{mk.scrollIntoView({block:'center'});$$(`mark[data-nid="${j}"]`).forEach(x=>x.classList.add('flash2'));if(mk.classList.contains('nmark')||mk.classList.contains('npin'))showNotePop(j,mk);},120);}
}
function orphanPin(n){
  let box=$('#orphans');if(!box){box=document.createElement('div');box.id='orphans';box.className='panel orphans';box.innerHTML='<b>📝 Notes on this page</b>';app.prepend(box);}
  const b=document.createElement('button');b.className='npin wide';b.dataset.nid=n.id;b.textContent='📝 '+n.quote.slice(0,60);box.appendChild(b);
}
function showNotePop(id,anchor){
  $$('.npop').forEach(x=>x.remove());const n=ST.notes&&ST.notes[id];if(!n||n.del)return;
  const p=document.createElement('div');p.className='npop';
  p.innerHTML=`<div class="nptext">${esc(n.text).replace(/\n/g,'<br>')}</div><div class="npmeta">${new Date(n.u||n.t).toLocaleDateString()}</div><div class="row-btns"><button class="btn sm ghost" data-a="edit">✎ Edit</button><button class="btn sm ghost danger" data-a="del">Delete</button><button class="btn sm ghost" data-a="x">✕</button></div>`;
  document.body.appendChild(p);
  const r=anchor.getBoundingClientRect();p.style.top=(r.bottom+window.scrollY+6)+'px';p.style.left=Math.max(8,Math.min(r.left+window.scrollX,window.scrollX+document.documentElement.clientWidth-p.offsetWidth-8))+'px';
  p.onclick=e=>{const a=e.target.dataset.a;if(a==='x')p.remove();if(a==='edit'){p.remove();noteEditor(n);}if(a==='del'){p.remove();delNote(id);}};
}
document.addEventListener('click',e=>{if(e.target.closest('#selbar,#hlbar'))return;const m=e.target.closest('.nmark,.npin,.hmark');if(m){if(document.getSelection().toString())return;e.preventDefault();e.stopPropagation();if(m.classList.contains('hmark'))showHLPop(m.dataset.nid,m);else showNotePop(m.dataset.nid,m);return;}
  if(!e.target.closest('.npop'))$$('.npop').forEach(x=>x.remove());},true);
function notes(a){
  const tab=a&&a[0]==='hl'?'hl':'notes';
  const every=notesAll().sort((x,y)=>(y.u||y.t)-(x.u||x.t));
  const nn=every.filter(n=>n.kind!=='hl'),hh=every.filter(n=>n.kind==='hl');
  const list=tab==='hl'?hh:nn;
  const card=n=>n.kind==='hl'
    ?`<article class="ncard" data-id="${n.id}"><div class="hlq"><mark class="hmark ${n.style==='ul'?'ul':'hl'}-${n.color||'y'}" data-nid="${n.id}">${esc(n.quote)}</mark></div>
      <div class="nfoot"><span class="muted">${n.style==='ul'?'Underline':'Highlight'} · ${HLC[n.color]||''} · ${esc(n.label||n.route)} · ${new Date(n.u||n.t).toLocaleDateString()}</span><div class="row-btns"><button class="btn sm" data-go="${n.id}">↗ Go there</button><button class="btn sm ghost" data-hn="${n.id}" title="Add a note">📝</button><button class="btn sm ghost danger" data-dl="${n.id}">🗑</button></div></div></article>`
    :`<article class="ncard" data-id="${n.id}"><blockquote>${esc(n.quote||'')}</blockquote><div class="nbody">${esc(n.text).replace(/\n/g,'<br>')}</div>
      <div class="nfoot"><span class="muted">${esc(n.label||n.route)} · ${new Date(n.u||n.t).toLocaleDateString()}</span><div class="row-btns"><button class="btn sm" data-go="${n.id}">↗ Go there</button><button class="btn sm ghost" data-ed="${n.id}">✎</button><button class="btn sm ghost danger" data-dl="${n.id}">🗑</button></div></div></article>`;
  app.innerHTML=`<div class="pagehead"><span class="crumbs">Notes &amp; Highlights</span><h1>📝 Notes &amp; Highlights</h1>
    <p>Select any text: <b>📝 Note</b> to write a note, or pick a colour in the bottom bar (🖍 highlight or <u>U</u> underline). Everything stays on your account.</p>
    <div class="seg ntabs"><a href="#notes" class="${tab==='notes'?'on':''}">📝 Notes (${nn.length})</a><a href="#notes-hl" class="${tab==='hl'?'on':''}">🖍 Highlights (${hh.length})</a></div>
    ${list.length?`<input id="nq" class="nsearch" type="search" placeholder="Search…">`:''}
    ${tab==='hl'&&hh.length?`<div class="row-btns hlfilter"><button class="btn sm ghost on" data-f="all">All</button>${Object.keys(HLC).map(c=>`<button class="hlc hc-${c}" data-f="${c}" title="${HLC[c]}"></button>`).join('')}<button class="btn sm ghost" data-f="ul">U̲ only</button></div>`:''}</div>
    ${list.length?`<div class="nlist">${list.map(card).join('')}</div>`
      :`<section class="panel"><p>${tab==='hl'?'No highlights yet. Select text, then pick a colour in the bottom bar.':'No notes yet. Select a word or a sentence anywhere and press <b>📝 Note</b>.'}</p></section>`}`;
  $$('[data-go]').forEach(b=>b.onclick=()=>{const n=ST.notes[b.dataset.go];try{sessionStorage.setItem('md-jumpnote',n.id);}catch(e){}
    if(n.qid){startQuiz('list',n.qid,1);}else{if(location.hash===n.route)route();else location.hash=n.route;}});
  $$('[data-ed]').forEach(b=>b.onclick=()=>noteEditor(ST.notes[b.dataset.ed]));
  $$('[data-hn]').forEach(b=>b.onclick=()=>{const h=ST.notes[b.dataset.hn];const ctx={route:h.route,label:h.label,qid:h.qid};noteEditorFor(h.quote,h.occ,ctx);});
  $$('[data-dl]').forEach(b=>b.onclick=()=>delNote(b.dataset.dl));
  const q=$('#nq');if(q)q.oninput=()=>{const v=q.value.toLowerCase();$$('.ncard').forEach(c=>c.hidden=!!v&&!c.textContent.toLowerCase().includes(v));};
  $$('.hlfilter button').forEach(b=>b.onclick=()=>{const f=b.dataset.f;$$('.hlfilter button').forEach(x=>x.classList.toggle('on',x===b));
    $$('.ncard').forEach(c=>{const n=ST.notes[c.dataset.id];c.hidden=!(f==='all'||(f==='ul'?n.style==='ul':n.color===f));});});
}
function noteEditorFor(quote,occ,ctx){noteEditor({quote,occ,_ctx:ctx});}


/* ---------- HIGHLIGHT / UNDERLINE (tools in the bottom bar) ---------- */
const HLC={y:'Yellow',g:'Green',b:'Blue',p:'Purple'};
let hlMode='hl';
(function(){
  const vb=$('#voicebar');if(!vb)return;
  const box=document.createElement('div');box.className='hlbar';box.id='hlbar';
  box.innerHTML=`<button class="hlm on" data-m="hl" title="Highlight">🖍</button><button class="hlm" data-m="ul" title="Underline"><u>U</u></button>${Object.keys(HLC).map(c=>`<button class="hlc hc-${c}" data-c="${c}" title="${HLC[c]}"></button>`).join('')}`;
  vb.appendChild(box);
  ['mousedown','pointerdown','touchstart'].forEach(ev=>box.addEventListener(ev,e=>{if(e.cancelable)e.preventDefault();},{passive:false}));
  box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.m){hlMode=b.dataset.m;$$('.hlm',box).forEach(x=>x.classList.toggle('on',x===b));box.classList.toggle('ulmode',hlMode==='ul');return;}
    if(b.dataset.c)addHL(b.dataset.c);});
})();
function hlToast(t){let x=$('#hltoast');if(!x){x=document.createElement('div');x.id='hltoast';x.className='hltoast';document.body.appendChild(x);}x.textContent=t;x.classList.add('on');clearTimeout(x._t);x._t=setTimeout(()=>x.classList.remove('on'),1800);}
function addHL(color){
  const sel=document.getSelection();let range=null,t='';
  if(sel&&sel.toString().trim()&&sel.rangeCount){range=sel.getRangeAt(0);t=sel.toString();}
  else if(lastRange&&Date.now()-selTime<10000&&selSnap){range=lastRange;t=selSnap.text;}
  if(!t||!range||!app.contains(range.commonAncestorContainer)){hlToast('Select some text first, then pick a colour.');return;}
  const q=t.replace(/\s+/g,' ').trim().slice(0,600);const ctx=pageCtx();const now=Date.now();
  const id='h'+now.toString(36)+Math.random().toString(36).slice(2,5);
  ST.notes=ST.notes||{};ST.notes[id]={id,kind:'hl',style:hlMode,color,quote:q,occ:occOf(range,q),t:now,u:now,...ctx};
  save();try{sel.removeAllRanges();}catch(e){}sayBtn.hidden=true;lastRange=null;
  if(!wrapQuote(ST.notes[id],`hmark ${hlMode==='ul'?'ul':'hl'}-${color}`))hlToast('Saved. It shows in Notes & Highlights.');
}
function showHLPop(id,anchor){
  $$('.npop').forEach(x=>x.remove());const n=ST.notes&&ST.notes[id];if(!n||n.del)return;
  const p=document.createElement('div');p.className='npop hlpop';
  p.innerHTML=`<div class="row-btns">${Object.keys(HLC).map(c=>`<button class="hlc hc-${c} ${c===n.color?'on':''}" data-c="${c}" title="${HLC[c]}"></button>`).join('')}<button class="btn sm ghost" data-a="style">${n.style==='ul'?'🖍 Highlight':'U̲ Underline'}</button></div>
    <div class="row-btns"><button class="btn sm ghost" data-a="note">📝 Add note</button><button class="btn sm ghost danger" data-a="del">Remove</button><button class="btn sm ghost" data-a="x">✕</button></div>`;
  document.body.appendChild(p);
  const r=anchor.getBoundingClientRect();p.style.top=(r.bottom+window.scrollY+6)+'px';p.style.left=Math.max(8,Math.min(r.left+window.scrollX,window.scrollX+document.documentElement.clientWidth-p.offsetWidth-8))+'px';
  const redraw=()=>{save();p.remove();route();};
  p.onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
    if(b.dataset.c){n.color=b.dataset.c;n.u=Date.now();redraw();}
    if(a==='style'){n.style=n.style==='ul'?'hl':'ul';n.u=Date.now();redraw();}
    if(a==='del'){p.remove();delNote(id);route();}
    if(a==='note'){p.remove();noteEditor({quote:n.quote,occ:n.occ});}
    if(a==='x')p.remove();};
}

/* ---------- make every German table cell tappable (one rule for the whole site) ---------- */
const EN_W=new Set('the of to is are and with for you your it its this that these those when after before always only at on by from or be my his her we they what how every like mostly sometimes which very too not one two three time day first then than can do does just each stem ending verb noun means mean said say word words letter letters sound sounds long short change changes same other there here has have had small big start end middle part used use usually page see who whose where why your yourself after into without but please thank thanks morning evening night week year months month days hours hour minutes father mother son daughter brother sister man woman child children parents grandpa grandma dog mouse husband wife'.split(' '));
const DE_W=new Set('der die das den dem des ein eine einen einem einer kein keine keinen mein meine meinen dein sein ihr unser euer ich du er es wir sie ist sind bin bist hat habe hast haben nicht und oder aber mit zu zum zur nach bei beim von vom aus am um im ins für auf wie was wo wer wann woher wohin gern sehr auch noch schon heute morgen uhr euro bitte danke ja nein hallo guten tag abend nacht kommt kommen geht gehen macht machen kann muss will möchte hätte gibt'.split(' '));
const EN_HEAD=/^(meaning|english|used with|rule|usually|reason|use|sound|page|recording|what|time|job \/ info|opposite \/ note|why|tip|note)/i;
function langScore(t){
  t=t.replace(/\([^)]*\)/g,' ');let de=0,en=0;
  if(/[äöüÄÖÜß]/.test(t))de+=2;
  (t.toLowerCase().match(/[a-zäöüß']+/g)||[]).forEach(w=>{if(DE_W.has(w))de++;if(EN_W.has(w))en++;});
  if(/(th|wh)/i.test(t)&&!/[äöüß]/.test(t)&&!/\b(theater|mathe|thema)\b/i.test(t))en+=.5;
  return {de,en};
}
const germanCell=x=>x.en===0||x.de>=2*x.en+1;
function tagSpeak(root){
  const SP=window.SPEAK||{};
  $$('td:not(.say),th:not(.say),.excard .ans ol:not(.whyl) li:not(.say)',root).forEach(c=>{if(c.closest('.tstamps')||c.querySelector('input,textarea'))return;const k=c.textContent.trim().replace(/\s+/g,' ');if(SP[k]){c.classList.add('say');c.dataset.speak=SP[k].join(' ¦ ');}});
  $$('td.de',root).forEach(c=>c.classList.add('say'));
  $$('.excard .ans ol:not(.whyl) li, .excard .ans .letter p',root).forEach(li=>{const x=li.textContent.trim(),v=langScore(x);if(x.length>=3&&!li.querySelector('input,textarea,a')&&germanCell(v)&&!/^[A-Z](\s|$)/.test(x))li.classList.add('say');});
  $$('table',root).forEach(tb=>{
    if(tb.classList.contains('tstamps'))return;
    const rows=$$('tr',tb);if(!rows.length)return;
    const head=rows[0].querySelector('th')?$$('th',rows[0]).map(th=>th.textContent.trim()):null;
    const body=head?rows.slice(1):rows;
    const cols={};
    body.forEach(r=>$$('td,th',r).forEach((c,i)=>{(cols[i]=cols[i]||[]).push(c);}));
    Object.entries(cols).forEach(([i,cells])=>{
      const sc=cells.map(c=>langScore(c.textContent));
      const enHead=head&&head[i]!==undefined&&EN_HEAD.test(head[i]);
      const pos=sc.filter(x=>x.de>x.en).length,neg=sc.filter(x=>x.en>x.de).length;
      const enCol=enHead||(neg>pos&&neg>=cells.length/2);
      cells.forEach((c,k)=>{const x=c.textContent.trim(),v=sc[k];
        if(!x||c.querySelector('input,textarea,button,a'))return;
        if(/^[\d\s.,:–-]+$/.test(x))return;
        if(/^\d+:\d\d(:\d\d)?\s+–/.test(x))return;
        const ok=enCol?(v.de>=2&&v.en===0):((c.colSpan||1)>=3?v.en===0&&v.de>0:germanCell(v));
        if(ok)c.classList.add('say');});
    });
  });
}
document.addEventListener('click',e=>{const sb=e.target.closest('.sayb');if(sb){e.preventDefault();say(sb.dataset.say,sb);return;}});
document.addEventListener('click',e=>{const c=e.target.closest('td.say,th.say,li.say,p.say');if(!c||document.getSelection().toString())return;if(c.dataset.speak){sayList(c.dataset.speak.split(' ¦ ').map(x=>[x,c]));return;}say(c.textContent,c);});

/* ---------- on-screen German keys (ä ö ü ß) for any text box ---------- */
(function(){
  const bar=document.createElement('div');bar.id='dekeys';bar.hidden=true;
  let caps=false,target=null;
  const draw=()=>{bar.innerHTML=`<span class="dk-l">Deutsch</span>${(caps?['Ä','Ö','Ü','ẞ']:['ä','ö','ü','ß']).map(c=>`<button type="button" data-c="${c==='ẞ'?'ß':c}">${c}</button>`).join('')}<button type="button" class="dk-sh ${caps?'on':''}" data-sh="1" title="Capital letters">⇧</button>`;};
  draw();document.body.appendChild(bar);
  const ok=el=>el&&((el.tagName==='INPUT'&&(el.type==='text'||el.type==='search'||!el.type))||el.tagName==='TEXTAREA')&&!el.closest('.acct-box');
  document.addEventListener('focusin',e=>{if(ok(e.target)){target=e.target;bar.hidden=false;}});
  document.addEventListener('focusout',()=>setTimeout(()=>{if(!ok(document.activeElement)){bar.hidden=true;target=null;}},120));
  bar.addEventListener('pointerdown',e=>e.preventDefault());
  bar.addEventListener('mousedown',e=>e.preventDefault());
  bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!target)return;
    if(b.dataset.sh){caps=!caps;draw();return;}
    const c=b.dataset.c,el=target;if(el.disabled||el.readOnly)return;
    const st=el.selectionStart??el.value.length,en=el.selectionEnd??el.value.length;
    el.setRangeText(c,st,en,'end');el.dispatchEvent(new Event('input',{bubbles:true}));el.focus();
    if(caps){caps=false;draw();}});
})();

/* ---------- LINKS & ABOUT ---------- */
function links(){
  app.innerHTML=`<div class="pagehead"><span class="crumbs">Links</span><h1>Links</h1><p>Hand-picked free resources that match what we covered.</p></div>
  ${LINKS.map(g=>`<section class="panel"><h2 style="margin-bottom:10px">${esc(g.group)}</h2><div class="linkgrid">${g.items.map(([t,u,d])=>`<a href="${u}" target="_blank" rel="noopener"><b>${esc(t)}</b><span>${esc(d)}</span></a>`).join('')}</div></section>`).join('')}`;
}
function about(){
  app.innerHTML=`<div class="pagehead"><span class="crumbs">About</span><h1>How this site works</h1></div>
  <section class="panel" style="line-height:1.7">
  <p><b>Lernen</b> is the complete review sheet, by topic. Every topic links to the matching exercises.</p>
  <p><b>Üben</b> has two collections: the exam-practice exercises and the pocket workbook. Type into the gaps, press <b>Check</b>, read the notes, then <b>Mark as done</b>.</p>
  <p><b>Lesen &amp; Hören</b>, <b>Aussprache</b> and any text you select use your device's German voice.</p>
  <p><b>Probetest</b> builds a new random test from every multiple-choice question on the site.</p>
  <p>Progress (done exercises, known cards) is saved in this browser only.</p>
  <p>New levels (A2 …) are added as new data files in <code>data/</code>, and a level switch will appear in the header.</p></section>`;
}

route();
})();
