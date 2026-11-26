/* Shared by index.html (daily tracker) and solution.html: loads the data files,
   works out the summary numbers and draws the daily chart. The chart keeps a
   fixed width per day and scrolls sideways; the y axis stays in place. */
(function(){
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dn(s){return Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/864e5}
function iso(n){return new Date(n*864e5).toISOString().slice(0,10)}
function lab(s){return (+s.slice(8,10))+' '+MON[+s.slice(5,7)-1]}
function pct(a,b){return b?100*a/b:0}
function fmt(n){return n.toLocaleString('en-IN')}
function sum(rs,k){return rs.reduce(function(s,r){return s+r[k]},0)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function getJSON(u){return fetch(u,{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error(u+' '+r.status);return r.json()})}

var CSS='.chart-frame{display:flex;position:relative}'
+'.chart-axis{flex:none;display:block}'
+'.chart-scroll{flex:1;min-width:0;overflow-x:auto;overflow-y:hidden;padding-bottom:6px;scrollbar-width:thin;scrollbar-color:var(--ref) var(--grid)}'
+'.chart-scroll::-webkit-scrollbar{height:8px}.chart-scroll::-webkit-scrollbar-track{background:var(--grid);border-radius:4px}.chart-scroll::-webkit-scrollbar-thumb{background:var(--ref);border-radius:4px}'
+'.chart-scroll:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}'
+'.chart-scroll svg{display:block;max-width:none}'
+'.chart-fade{position:absolute;top:0;bottom:14px;width:32px;pointer-events:none;transition:opacity .15s}'
+'.chart-fade.l{background:linear-gradient(90deg,var(--card),transparent)}'
+'.chart-fade.r{right:0;background:linear-gradient(270deg,var(--card),transparent)}'
+'.chart .tip{z-index:2}';

function load(){
 return Promise.all([
  getJSON('data/tracker.json'),
  getJSON('data/releases.json'),
  getJSON('data/target.json').catch(function(){return null})
 ]);
}

// A slot day is final once the system has had 4 days to remove its unanswered bookings.
function prepare(t){
 var rows=t.rows.slice().sort(function(a,b){return a.d<b.d?-1:1});
 var genDay=dn(new Date(t.generated_at).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}));
 rows.forEach(function(r){r.final=genDay-dn(r.d)>=4});
 var oct=rows.filter(function(r){return r.d.slice(0,7)==='2026-10'});
 var shown=rows.filter(function(r){return r.d>='2026-11-01'});
 var l7=shown.filter(function(r){return r.final}).slice(-7);
 var wait=shown.filter(function(r){return !r.final&&r.open_now>0});
 return {rows:rows,shown:shown,last:rows[rows.length-1],
  oct:{a:sum(oct,'assigned'),n:sum(oct,'no_answer'),p:pct(sum(oct,'no_answer'),sum(oct,'assigned'))},
  l7:{rows:l7,a:sum(l7,'assigned'),n:sum(l7,'no_answer'),p:pct(sum(l7,'no_answer'),sum(l7,'assigned'))},
  wait:{rows:wait,n:sum(wait,'open_now')},
  generated:new Date(t.generated_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+' IST',
  source:t.source};
}

function targetText(tg){return 'Target: '+tg.value+'% by '+lab(tg.d)}

function draw(box,tip,S,rel,tg){
 if(!document.getElementById('tracker-chart-css')){var st=document.createElement('style');st.id='tracker-chart-css';st.textContent=CSS;document.head.appendChild(st)}
 var rows=S.rows,DW=16,AX=44,H=360,y0=48,yB=312,PAD=20;
 var start=dn(rows[0].d),ends=[dn(S.last.d)].concat(rel.map(function(e){return dn(e.d)}));
 if(tg)ends.push(dn(tg.d));
 var end=Math.max.apply(null,ends)+3,PW=(end-start+1)*DW+PAD*2;
 function xOf(s){return PAD+(dn(s)-start)*DW}
 var peak=Math.max(15,Math.max.apply(null,rows.map(function(r){return pct(r.no_answer+(r.final?0:r.open_now),r.assigned)})));
 var ymax=Math.ceil(peak/5)*5,octP=S.oct.p;
 function yOf(v){return yB-v/ymax*(yB-y0)}
 var ax=[],g=[],ticks=[];
 for(var v=0;v<=ymax;v+=5){
  ax.push('<text x="'+(AX-8)+'" y="'+(yOf(v)+4)+'" text-anchor="end" font-size="12" fill="var(--muted)">'+v+'%</text>');
  g.push('<line x1="0" x2="'+PW+'" y1="'+yOf(v)+'" y2="'+yOf(v)+'" stroke="var(--grid)"/>');
 }
 for(var n=start;n<=end;n++){var s=iso(n),dd=+s.slice(8,10);
  if(dd===1&&n>start)g.push('<line x1="'+xOf(s)+'" x2="'+xOf(s)+'" y1="'+y0+'" y2="'+yB+'" stroke="var(--grid)"/>');
  if(dd===1||dd===8||dd===15||dd===22)ticks.push('<text x="'+(xOf(s)+DW/2)+'" y="'+(yB+20)+'" text-anchor="middle" font-size="12" fill="'+(dd===1?'var(--ink)':'var(--muted)')+'"'+(dd===1?' font-weight="600"':'')+'>'+lab(s)+'</text>');
 }
 // Target: a highlighted column on its date, a dashed level from the first release to that date, and a label on top.
 var tgBack='',tgFront='';
 if(tg){
  var tx=xOf(tg.d),tc=tx+DW/2,ty=yOf(tg.value);
  var from=rel.length?Math.min.apply(null,rel.map(function(e){return dn(e.d)})):dn(S.last.d)+1;
  tgBack='<rect x="'+(tx-3)+'" y="'+(y0-14)+'" width="'+(DW+6)+'" height="'+(yB-y0+14)+'" rx="4" fill="var(--target-soft)"/>';
  tgFront='<g><title>'+esc(targetText(tg)+(tg.detail?' · '+tg.detail:''))+'</title>'
   +'<line x1="'+(PAD+(from-start)*DW+DW/2)+'" x2="'+tc+'" y1="'+ty+'" y2="'+ty+'" stroke="var(--target)" stroke-width="2" stroke-dasharray="6 4"/>'
   +'<path d="M'+tc+' '+(ty-8)+'l8 8l-8 8l-8-8z" fill="var(--target)" stroke="var(--card)" stroke-width="2"/>'
   +'<g class="tpill"><rect y="8" height="26" rx="13" fill="var(--target)"/><text y="25.5" font-size="13" font-weight="700" fill="var(--target-ink)">'+esc(targetText(tg))+'</text></g></g>';
 }
 var bars=rows.map(function(r){var a=pct(r.no_answer,r.assigned),w=r.final?0:pct(r.open_now,r.assigned),x=xOf(r.d)+1,bw=DW-2;
  return '<rect x="'+x+'" y="'+yOf(a)+'" width="'+bw+'" height="'+(yB-yOf(a))+'" fill="var(--accent)" rx="2"/>'+(w>0?'<rect x="'+x+'" y="'+yOf(a+w)+'" width="'+bw+'" height="'+(yOf(a)-yOf(a+w))+'" fill="var(--accent-soft)" rx="2"/>':'')}).join('');
 // October average: label just after the latest data and releases, or at the start if the target sits there.
 var lastMark=Math.max.apply(null,[dn(S.last.d)].concat(rel.map(function(e){return dn(e.d)})));
 var olx=PAD+(lastMark-start+1)*DW+8;if(tg&&olx+170>xOf(tg.d))olx=PAD+4;
 var octLine='<line x1="0" x2="'+PW+'" y1="'+yOf(octP)+'" y2="'+yOf(octP)+'" stroke="var(--ref)" stroke-dasharray="5 4"/><text x="'+olx+'" y="'+(yOf(octP)-6)+'" font-size="12" fill="var(--muted)">October average '+octP.toFixed(1)+'%</text>';
 var marks=rel.map(function(e,k){var x=xOf(e.d)+DW/2;return '<line x1="'+x+'" x2="'+x+'" y1="'+(y0-8+k*16)+'" y2="'+yB+'" stroke="var(--mark)" stroke-dasharray="2 3"/><text x="'+(x+5)+'" y="'+(y0+2+k*16)+'" font-size="12" fill="var(--ink)">'+esc(lab(e.d)+' · '+e.label)+'</text>'}).join('');
 var hits=rows.map(function(r,i){return '<rect data-i="'+i+'" x="'+xOf(r.d)+'" y="'+y0+'" width="'+DW+'" height="'+(yB-y0)+'" fill="transparent"/>'}).join('');
 var name='Share of bookings with a technician removed with no answer, by slot day, '+lab(rows[0].d)+' to '+lab(S.last.d)+', with release dates'+(tg?' and the target of '+tg.value+'% by '+lab(tg.d):'')+' marked';
 box.insertAdjacentHTML('afterbegin','<div class="chart-frame">'
  +'<svg class="chart-axis" width="'+AX+'" height="'+H+'" aria-hidden="true">'+ax.join('')+'</svg>'
  +'<div class="chart-scroll" tabindex="0" role="region" aria-label="Daily chart, scrolls sideways">'
  +'<svg width="'+PW+'" height="'+H+'" role="img" aria-label="'+esc(name)+'">'+g.join('')+tgBack+bars+octLine+tgFront+marks
  +'<line x1="0" x2="'+PW+'" y1="'+yB+'" y2="'+yB+'" stroke="var(--ref)"/>'+ticks.join('')+hits+'</svg></div>'
  +'<div class="chart-fade l" style="left:'+AX+'px"></div><div class="chart-fade r"></div></div>');
 var sc=box.querySelector('.chart-scroll'),fl=box.querySelector('.chart-fade.l'),fr=box.querySelector('.chart-fade.r');
 // Size the target label to its text and keep it inside the chart.
 var pill=box.querySelector('.tpill');
 if(pill){var t=pill.querySelector('text'),w=t.getBBox().width+24,px=Math.min(Math.max(tc-w/2,4),PW-w-4);
  pill.querySelector('rect').setAttribute('x',px);pill.querySelector('rect').setAttribute('width',w);t.setAttribute('x',px+12)}
 // Open on the latest days and the target; fall back to the latest days on narrow screens.
 var maxS=sc.scrollWidth-sc.clientWidth,pos=maxS,lastX=xOf(S.last.d);
 if(lastX<pos+DW)pos=Math.max(0,lastX-sc.clientWidth*0.3);
 sc.scrollLeft=pos;
 function fades(){var m=sc.scrollWidth-sc.clientWidth;fl.style.opacity=sc.scrollLeft>2?1:0;fr.style.opacity=sc.scrollLeft<m-2?1:0}
 fades();sc.addEventListener('scroll',function(){fades();tip.style.display='none'},{passive:true});
 function show(el,ev){var r=rows[+el.getAttribute('data-i')],b=box.getBoundingClientRect();
  tip.innerHTML='<b>'+lab(r.d)+'</b>'+fmt(r.assigned)+' with a technician<br>'+fmt(r.installed)+' installed · '+fmt(r.csp_reason)+' closed with a reason<br>'+fmt(r.no_answer)+' removed with no answer ('+pct(r.no_answer,r.assigned).toFixed(1)+'%)'+(!r.final&&r.open_now?'<br>'+fmt(r.open_now)+' still waiting for an answer':'');
  tip.style.display='block';var x=ev.clientX-b.left+14,y=ev.clientY-b.top+14;if(x+240>b.width)x=Math.max(0,ev.clientX-b.left-250);tip.style.left=x+'px';tip.style.top=y+'px'}
 box.querySelectorAll('rect[data-i]').forEach(function(el){
  el.addEventListener('mousemove',function(ev){show(el,ev)});
  el.addEventListener('click',function(ev){show(el,ev)});
  el.addEventListener('mouseleave',function(){tip.style.display='none'})});
}

window.Tracker={dn:dn,lab:lab,pct:pct,fmt:fmt,esc:esc,load:load,prepare:prepare,draw:draw,targetText:targetText};
})();
