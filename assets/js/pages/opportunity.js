/* Opportunity detail: reads ?id= and fills opportunity.html from the loaded data. */
(function(){var H=window.HUB,T=H.taxonomy;
H.ready.then(function(){var q=new URLSearchParams(location.search).get('id');if(q&&H.live&&!(H.opportunities||[]).some(function(x){return x.id===q}))return H.fetchFresh().catch(function(){})}).then(function(){
  var p=new URLSearchParams(location.search),id=p.get('id'),list=H.opportunities||[];
  var o=list.filter(function(x){return x.id===id})[0]||(id?null:list[0]),root=document.getElementById('detail'),nf=document.getElementById('not-found');
  if(!o){root.hidden=true;nf.hidden=false;document.title='الفرصة مش موجودة | مجتمع خوارزم';return}
  var t=T.types[o.type]||T.types.grant;document.title=o.title+' | مجتمع خوارزم';
  var md=document.querySelector('meta[name=description]');if(md)md.content=(o.summary||o.title).slice(0,160);
  function bind(k,v){document.querySelectorAll('[data-bind="'+k+'"]').forEach(function(e){e.textContent=v})}
  function items(k,a){var e=document.querySelector('[data-list="'+k+'"]'),box=e.closest('section');if(!a||!a.length){box.hidden=true;return}
    e.innerHTML=a.map(function(x,i){return k==='steps'?'<li class="cluster" style="margin-bottom:14px"><span class="num sketch">'+(i+1).toLocaleString('ar-EG')+'</span><span style="flex:1">'+H.esc(x)+'</span></li>':'<li style="margin-bottom:8px">'+H.line(x)+'</li>'}).join('')}
  bind('title',o.title);bind('crumb',o.title);bind('org',o.org||'—');bind('deadline',o.deadline?H.fmtDate(o.deadline):'مفتوحة');bind('summary',o.summary||'');
  bind('country',T.countries[o.country]||'');bind('status',T.statuses[o.status]||'');bind('funding',T.funding[o.funding]||'');
  var sm=document.querySelector('[data-bind="summary"]');if(!o.summary)sm.closest('section').hidden=true;else sm.className='t-body-lg';
  document.querySelector('[data-bind="type"]').innerHTML=H.ic(t.icon,16,2.2)+t.label;
  items('eligibility',o.eligibility);items('benefits',o.benefits);items('steps',o.steps);
  document.querySelectorAll('[data-apply]').forEach(function(a){if(o.applyUrl&&o.applyUrl!=='#')a.href=H.safeUrl(o.applyUrl);else{a.hidden=true}});
  var rel=list.filter(function(x){return x.id!==o.id}).slice(0,3);document.getElementById('related').innerHTML=rel.map(H.oppCard).join('');if(!rel.length)document.getElementById('related').closest('div').hidden=true;
});})();
