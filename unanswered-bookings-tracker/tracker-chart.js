/* Shared by index.html (daily tracker) and solution.html: loads the data files,
   works out the summary numbers and draws the daily chart. */
(function(){
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dn(s){return Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/864e5}
function iso(n){return new Date(n*864e5).toISOString().slice(0,10)}
function lab(s){return (+s.slice(8,10))+' '+MON[+s.slice(5,7)-1]}
function pct(a,b){return b?100*a/b:0}
function fmt(n){return n.toLocaleString('en-IN')}
function sum(rs,k){return rs.reduce(function(s,r){return s+r[k]},0)}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

function load(){
 return Promise.all([
  fetch('data/tracker.json',{cache:'no-store'}).then(function(r){return r.json()}),
  fetch('data/releases.json',{cache:'no-store'}).then(function(r){return r.json()})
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

function draw(box,tip,S,rel){
 var shown=S.shown,last=S.last,octP=S.oct.p;
 var start=dn('2026-11-01'),end=Math.max(dn(last.d),Math.max.apply(null,rel.map(function(e){return dn(e.d)})))+10;
 var span=end-start+1,W=960,H=360,x0=48,plotW=W-x0-16,y0=44,yB=310,bw=plotW/span;
 var peak=Math.max(15,Math.max.apply(null,shown.map(function(r){return pct(r.no_answer+(r.final?0:r.open_now),r.assigned)})));
 var ymax=Math.ceil(peak/5)*5;
 function xOf(s){return x0+(dn(s)-start)*bw}
 function yOf(v){return yB-v/ymax*(yB-y0)}
 var g=[];
 for(var v=0;v<=ymax;v+=5){g.push('<line x1="'+x0+'" x2="'+(x0+plotW)+'" y1="'+yOf(v)+'" y2="'+yOf(v)+'" stroke="var(--grid)"/><text x="'+(x0-8)+'" y="'+(yOf(v)+4)+'" text-anchor="end" font-size="12" fill="var(--muted)">'+v+'%</text>')}
 var bars=shown.map(function(r){var a=pct(r.no_answer,r.assigned),w=r.final?0:pct(r.open_now,r.assigned),x=xOf(r.d)+1,bwid=Math.max(bw-2,1);
  return '<rect x="'+x+'" y="'+yOf(a)+'" width="'+bwid+'" height="'+(yB-yOf(a))+'" fill="var(--accent)" rx="2"/>'+(w>0?'<rect x="'+x+'" y="'+yOf(a+w)+'" width="'+bwid+'" height="'+(yOf(a)-yOf(a+w))+'" fill="var(--accent-soft)" rx="2"/>':'')}).join('');
 var octLine='<line x1="'+x0+'" x2="'+(x0+plotW)+'" y1="'+yOf(octP)+'" y2="'+yOf(octP)+'" stroke="var(--ref)" stroke-dasharray="5 4"/><text x="'+(x0+plotW)+'" y="'+(yOf(octP)-6)+'" text-anchor="end" font-size="12" fill="var(--muted)">October average '+octP.toFixed(1)+'%</text>';
 var marks=rel.map(function(e,k){var x=xOf(e.d)+bw/2;return '<line x1="'+x+'" x2="'+x+'" y1="'+(y0-8+k*16)+'" y2="'+yB+'" stroke="var(--mark)" stroke-dasharray="2 3"/><text x="'+(x+5)+'" y="'+(y0+2+k*16)+'" font-size="12" fill="var(--ink)">'+esc(lab(e.d)+' · '+e.label)+'</text>'}).join('');
 var ticks=[];for(var n=start;n<=end;n+=7){var s=iso(n);ticks.push('<text x="'+(xOf(s)+bw/2)+'" y="'+(yB+20)+'" text-anchor="middle" font-size="12" fill="var(--muted)">'+lab(s)+'</text>')}
 var hits=shown.map(function(r,i){return '<rect data-i="'+i+'" x="'+xOf(r.d)+'" y="'+y0+'" width="'+bw+'" height="'+(yB-y0)+'" fill="transparent"/>'}).join('');
 var svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Share of bookings with a technician removed with no answer, by slot day, with release dates marked">'+g.join('')+bars+octLine+marks+'<line x1="'+x0+'" x2="'+(x0+plotW)+'" y1="'+yB+'" y2="'+yB+'" stroke="var(--ref)"/>'+ticks.join('')+hits+'</svg>';
 box.insertAdjacentHTML('afterbegin',svg);
 box.querySelectorAll('rect[data-i]').forEach(function(el){
  el.addEventListener('mousemove',function(ev){var r=shown[+el.getAttribute('data-i')],b=box.getBoundingClientRect();
   tip.innerHTML='<b>'+lab(r.d)+'</b>'+fmt(r.assigned)+' with a technician<br>'+fmt(r.installed)+' installed · '+fmt(r.csp_reason)+' closed with a reason<br>'+fmt(r.no_answer)+' removed with no answer ('+pct(r.no_answer,r.assigned).toFixed(1)+'%)'+(!r.final&&r.open_now?'<br>'+fmt(r.open_now)+' still waiting for an answer':'');
   tip.style.display='block';var x=ev.clientX-b.left+14,y=ev.clientY-b.top+14;if(x+240>b.width)x=ev.clientX-b.left-250;tip.style.left=x+'px';tip.style.top=y+'px'});
  el.addEventListener('mouseleave',function(){tip.style.display='none'})});
}

window.Tracker={dn:dn,lab:lab,pct:pct,fmt:fmt,esc:esc,load:load,prepare:prepare,draw:draw};
})();
