/* Component system: light-DOM custom elements. One definition = one reusable piece of UI.
   <hub-icon> <hub-header> <hub-footer> <hub-opp-list>. Static pages carry real content; components carry shared chrome. */
(function(){
var H=window.HUB,S=H.site,T=H.taxonomy;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function ic(n,s,w,c){return H.icon(n,{size:s,stroke:w,color:c})}
function line(t,cls){return /^\[/.test(t)?'<p class="placeholder">'+esc(t)+'</p>':'<p class="'+(cls||'muted')+'">'+esc(t)+'</p>'}
H.ic=ic;H.esc=esc;H.line=line;

H.safeUrl=function(u){return /^(https?:\/\/|mailto:|\/|#)/.test(u||'')?u:'#'};
H.fmtDate=function(d){return /^\d{4}-\d{2}-\d{2}$/.test(d||'')?new Date(d+'T00:00:00').toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'}):(d||'')};
H.opt=function(col,k){var f=HUB_SCHEMA.collections[col].fields.filter(function(x){return x.k===k})[0];return f&&f.options||{}};
H.oppCard=function(o){var t=T.types[o.type]||T.types.grant,f=T.funding[o.funding];
  return '<article class="card opp-card sketch lift"><div class="opp-card__top"><span class="chip bg-'+t.bg+'">'+ic(t.icon,16,2.2)+t.label+'</span>'+(f?'<span class="chip'+(o.funding==='free'?' bg-green':'')+'">'+f+'</span>':'')+'</div>'
  +'<h3 class="t-h4 card__title"><a class="opp-card__link" href="opportunity.html?id='+encodeURIComponent(o.id)+'">'+esc(o.title)+'</a></h3>'+(o.org?line(o.org):'')+'<div style="height:8px"></div>'+(o.deadline?line('آخر موعد: '+H.fmtDate(o.deadline)):'<p class="muted">مفتوحة بدون موعد محدد</p>')
  +'<div class="cluster opp-card__tags"><span class="chip chip--sm">'+(T.countries[o.country]||'')+'</span><span class="chip chip--sm">'+(T.statuses[o.status]||'')+'</span></div><span class="more">التفاصيل ←</span></article>'};
H.skeletonCard=function(){return '<div class="card sketch"><div class="skeleton" style="height:24px;width:40%"></div><div class="skeleton" style="height:30px;margin:18px 0"></div><div class="skeleton" style="height:22px;margin-bottom:10px"></div><div class="skeleton" style="height:22px;width:70%"></div></div>'};

function define(n,c){if(!customElements.get(n))customElements.define(n,c)}

define('hub-icon',class extends HTMLElement{connectedCallback(){this.style.display='inline-flex';this.style.flex='none';
  this.innerHTML=ic(this.getAttribute('name'),+this.getAttribute('size')||24,+this.getAttribute('stroke')||2,this.getAttribute('color')||undefined)}});

define('hub-header',class extends HTMLElement{connectedCallback(){var cur=document.body.dataset.page;
  var links=S.nav.map(function(n){return '<a href="'+n.href+'"'+(n.key===cur?' aria-current="page"':'')+'>'+n.label+'</a>'}).join('');
  var m=S.nav.map(function(n){return '<a class="mmenu__link sketch" href="'+n.href+'">'+ic(n.icon,24)+n.label+'</a>'}).join('');
  this.innerHTML='<header class="site-header"><input type="checkbox" id="menu-toggle" class="menu-toggle" aria-label="فتح القائمة">'
  +'<div class="container site-header__bar"><a class="brand" href="index.html"><img class="brand__logo" src="'+S.logo+'" alt="خوارزم" width="50" height="50"><span class="brand__name">'+S.name+'</span></a>'
  +'<nav class="nav" aria-label="القائمة الرئيسية">'+links+'</nav><a class="btn btn--light btn--sm nav-cta sketch" data-link="official" href="#">الموقع الرسمي ↗</a>'
  +'<label class="burger sketch" for="menu-toggle" aria-label="القائمة">'+ic('menu',26)+'</label></div><div class="rule"></div>'
  +'<div class="mmenu container">'+m+'<a class="btn btn--block sketch" data-link="official" href="#">الموقع الرسمي ↗</a></div></header>'}});

define('hub-footer',class extends HTMLElement{connectedCallback(){var d='M0 24',x;for(x=0;x<1360;x+=40)d+=' Q'+(x+20)+' 0 '+(x+40)+' 24';
  var soc=S.social.map(function(s){return '<a class="soc sketch fill-'+s[3]+'" data-link="'+s[0]+'" href="#" aria-label="'+s[1]+'">'+ic(s[2],26)+'</a>'}).join('');
  var cols=S.footer.map(function(c){return '<div><div class="site-footer__head">'+c.title+'</div>'+c.links.map(function(l){return '<a class="site-footer__link"'+(l[2]?' data-link="'+l[2]+'"':'')+' href="'+l[1]+'">'+l[0]+'</a>'}).join('')+'</div>'}).join('');
  var yr=new Intl.NumberFormat('ar-EG',{useGrouping:false}).format(new Date().getFullYear());
  this.innerHTML='<footer class="site-footer"><svg class="site-footer__edge" viewBox="0 0 1360 24" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" fill="#0B1F44" filter="url(#hub-rough-sm)"/></svg><div class="container">'
  +'<div class="site-footer__top"><div><p class="hand-note">تابعنا عشان توصلك الفرص أول بأول</p><p class="t-h3 site-footer__title">خليك قريب من الفرص</p></div><div class="social">'+soc+'</div></div>'
  +'<div class="site-footer__cols"><div class="site-footer__brand"><a class="brand" href="index.html"><img class="brand__logo" src="'+S.logo+'" alt="" width="50" height="50"><span class="brand__name">'+S.name+'</span></a><p style="max-width:300px">بنجمع المنح والفرص المجانية، ونقدم محتوى برمجة وكورسات بالعربي.</p></div>'+cols+'</div>'
  +'<div class="site-footer__bottom"><span>© '+yr+' '+S.name+'</span><span class="cluster" style="--cluster:8px">اتعمل بإيدينا '+ic('heart',18,2,'#F0B323').replace('fill="none"','fill="#F0B323"')+'</span></div></div></footer>'}});

define('hub-opp-list',class extends HTMLElement{connectedCallback(){var me=this,p=new URLSearchParams(location.search);
  this.limit=+this.getAttribute('limit')||0;this.withFilters=this.hasAttribute('filters');this.st={type:'all',status:'all',country:'all',q:''};
  if(T.types[p.get('type')])this.st.type=p.get('type');
  var groups=[['type','النوع',T.types],['status','الحالة',T.statuses],['country','الدولة',T.countries]];
  var f='';if(this.withFilters){f='<div class="filters__search"><label class="search sketch"><span class="visually-hidden">بحث</span>'+ic('search',22)+'<input type="search" placeholder="ابحث عن منحة أو مسابقة..." data-q></label></div><div class="filters">'
    +groups.map(function(g){var opts=[['all','الكل']].concat(Object.keys(g[2]).map(function(k){var v=g[2][k];return[k,v.label||v]}));
      return '<div class="filters__row"><span class="filters__label">'+g[1]+'</span><div class="choice">'+opts.map(function(o){var id='f-'+g[0]+'-'+o[0];
        return '<input type="radio" name="'+g[0]+'" id="'+id+'" value="'+o[0]+'"'+(me.st[g[0]]===o[0]?' checked':'')+'><label class="chip" for="'+id+'">'+o[1]+'</label>'}).join('')+'</div></div>'}).join('')+'</div>'}
  this.innerHTML=f+'<div class="grid grid--3" aria-live="polite" data-grid></div><div class="empty card sketch" data-empty hidden>'+ic('search',54,1.8)+'<h3 class="t-h3">مفيش فرص بالشكل ده دلوقتي</h3><p class="muted">جرّب تغيّر الفلتر، أو ارجع لكل الفرص.</p><button type="button" class="btn sketch mt-2" data-reset>كل الفرص</button></div>';
  this.grid=this.querySelector('[data-grid]');this.empty=this.querySelector('[data-empty]');
  this.addEventListener('change',function(e){if(e.target.name){me.st[e.target.name]=e.target.value;me.update()}});
  var q=this.querySelector('[data-q]');if(q)q.addEventListener('input',function(){me.st.q=q.value.trim();me.update()});
  this.querySelector('[data-reset]').addEventListener('click',function(){me.st={type:'all',status:'all',country:'all',q:''};me.querySelectorAll('input[type=radio][value=all]').forEach(function(r){r.checked=true});if(q)q.value='';me.update()});
  var n=this.limit||6;this.grid.innerHTML=Array(n+1).join(H.skeletonCard());
  H.ready.then(function(){me.update()});
 }
 update(){var s=this.st,list=H.opportunities.filter(function(o){return(s.type==='all'||o.type===s.type)&&(s.status==='all'||o.status===s.status)&&(s.country==='all'||o.country===s.country)&&(!s.q||(o.title+o.org).indexOf(s.q)>-1)});
  if(this.limit)list=list.slice(0,this.limit);this.grid.innerHTML=list.map(H.oppCard).join('');this.empty.hidden=list.length>0}});

var SU=function(u){return esc(H.safeUrl(u))},FILLS=['blue','yellow','purple'];
function empty(icon,title,text){return '<div class="empty card sketch mt-3">'+ic(icon,54,1.8)+'<h3 class="t-h3">'+title+'</h3><p class="muted">'+text+'</p></div>'}
define('hub-announcement',class extends HTMLElement{connectedCallback(){var me=this;H.ready.then(function(){var a=(H.settings||{}).announcement;if(!a||!a.enabled||!a.text){me.hidden=true;return}
  me.innerHTML='<div class="announce announce--'+esc(a.tone||'info')+'" role="region" aria-label="إعلان"><div class="container announce__in"><span>'+esc(a.text)+'</span>'+(a.linkUrl?'<a class="announce__link" href="'+SU(a.linkUrl)+'">'+esc(a.linkLabel||'اعرف أكتر')+' ←</a>':'')+'</div></div>'})}});
define('hub-groups',class extends HTMLElement{connectedCallback(){var me=this;H.ready.then(function(){var g=H.groups||[];
  me.innerHTML=g.length?'<div class="grid grid--3 mt-3">'+g.map(function(x,i){var b='';
    if(x.whatsappUrl)b+='<a class="btn btn--light sketch" href="'+SU(x.whatsappUrl)+'" rel="noopener">'+ic('wa',18,2.2)+' واتساب</a>';
    if(x.telegramUrl)b+='<a class="btn btn--light sketch" href="'+SU(x.telegramUrl)+'" rel="noopener">'+ic('tg',18,2.2)+' تيليجرام</a>';
    return '<article class="card sketch fill-'+FILLS[i%3]+' lift" style="padding:26px"><div class="cluster between"><span class="icon-tile sketch">'+ic('users',28)+'</span>'+(x.members?'<span class="chip">'+esc(x.members)+' عضو</span>':'')+'</div><h3 class="t-h4 card__title">'+esc(x.title)+'</h3>'+(x.description?line(x.description):'')+'<div class="cluster mt-2">'+(b||'<span class="placeholder">رابط الانضمام قريبًا</span>')+'</div></article>'}).join('')+'</div>'
    :empty('users','الجروبات قريبًا','تابعنا على يوتيوب وهنعلن أول ما تتفتح.');H.wire&&H.wire()})}});
define('hub-activities',class extends HTMLElement{connectedCallback(){var me=this,AS={active:['شغال','green'],soon:['قريبًا','yellow'],done:['خلص','white']};H.ready.then(function(){var a=H.activities||[];
  me.innerHTML=a.length?'<div class="card sketch mt-3" style="padding:10px 28px">'+a.map(function(x){var s=AS[x.status]||AS.active;return '<div class="activity"><span class="chip bg-'+s[1]+'">'+s[0]+'</span><h3 class="t-h4">'+(x.url?'<a href="'+SU(x.url)+'">'+esc(x.title)+'</a>':esc(x.title))+'</h3>'+(x.date?(/^\[/.test(x.date)?'<span class="placeholder">'+esc(x.date)+'</span>':'<span class="muted">'+esc(H.fmtDate(x.date))+'</span>'):'')+'</div>'}).join('')+'</div>'
    :empty('pencil','مفيش أنشطة معلنة دلوقتي','هنضيفها هنا أول ما نبدأ.')})}});
define('hub-courses',class extends HTMLElement{connectedCallback(){var me=this,LV=H.opt('courses','level');H.ready.then(function(){var a=H.courses||[];
  me.innerHTML=a.length?'<div class="grid grid--3 mt-3">'+a.map(function(x){var open=x.status==='open';
    return '<article class="card sketch lift"><span class="chip bg-'+(open?'green':'yellow')+'">'+ic(open?'check':'clock',16,2.2)+(open?'متاح':'قريبًا')+'</span><h3 class="t-h4 card__title">'+esc(x.title)+'</h3>'
    +(LV[x.level]?'<p class="muted">المستوى: '+LV[x.level]+'</p>':'')+(x.duration?line('المدة: '+x.duration):'')+(x.description?'<p class="muted mt-1">'+esc(x.description)+'</p>':'')
    +(open&&x.url?'<a class="btn sketch mt-2" href="'+SU(x.url)+'" rel="noopener">ابدأ الكورس ←</a>':'')+'</article>'}).join('')+'</div>'
    :empty('book','أول كورس جاي قريب','تابع القناة والجروبات عشان تعرف أول ما ينزل.')})}});
define('hub-youtube',class extends HTMLElement{connectedCallback(){var me=this;
  me.innerHTML='<div class="video-card sketch"><div class="video-card__thumb skeleton"></div><div class="skeleton" style="height:26px;margin-top:12px"></div></div>';
  function fallback(){me.innerHTML='<div class="video-card sketch"><div class="video-card__thumb hatch">'+H.icon('play',{size:90,stroke:3})+'</div><p class="placeholder">[آخر فيديو يظهر هنا بعد ربط القناة]</p><a class="more" data-link="youtube" href="#">افتح القناة ↗</a></div>';H.wire&&H.wire()}
  function show(v){if(!/^[\w-]{11}$/.test(v.id||''))return fallback();var d=v.publishedAt?new Date(v.publishedAt).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric'}):'';
    me.innerHTML='<div class="video-card sketch"><div class="video-card__thumb"><button type="button" class="video-card__btn" data-play aria-label="شغّل الفيديو: '+esc(v.title)+'"><img src="https://i.ytimg.com/vi/'+v.id+'/hqdefault.jpg" alt="" width="480" height="360" loading="lazy"><span class="video-card__play">'+H.icon('play',{size:78,stroke:3})+'</span></button></div>'
    +'<p class="t-h4 video-card__title">'+esc(v.title)+'</p><div class="cluster between"><span class="muted t-small">'+d+'</span><a href="https://www.youtube.com/watch?v='+v.id+'" rel="noopener" target="_blank">افتح على يوتيوب ↗</a></div></div>';
    me.querySelector('[data-play]').addEventListener('click',function(){me.querySelector('.video-card__thumb').innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+v.id+'?autoplay=1&rel=0" title="'+esc(v.title)+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'})}
  H.ready.then(function(){if(!H.live)return fallback();H.cached('/api/youtube/latest','yt',600000,3600000,6000).then(show).catch(fallback)})}});
})();
