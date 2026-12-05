/* Data loader. One request (/api/public) feeds every component; exposes HUB.ready (Promise) and HUB.live (true = real data).
   Browser cache (localStorage, stale-while-revalidate): < 30 s old = no network at all; < 5 min = shown instantly and refreshed in the background for the next page;
   older = waits for the network; API down/offline = any saved copy; only then the placeholder data (also used on file://). Admin writes clear it (admin.js). */
(function(){var H=window.HUB=window.HUB||{};
  var staticOpps=H.opportunities||[],P='hub:c1:';
  function rd(k){try{var o=JSON.parse(localStorage.getItem(P+k));return o&&o.d?o:null}catch(_){return null}}
  function wr(k,d){try{localStorage.setItem(P+k,JSON.stringify({t:Date.now(),d:d}))}catch(_){}}
  H.cached=function(url,key,fresh,stale,ms){var c=rd(key),age=c?Date.now()-c.t:Infinity;
    function net(){var ctl=new AbortController(),t=setTimeout(function(){ctl.abort()},ms||5000);
      return fetch(url,{signal:ctl.signal}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){clearTimeout(t);wr(key,d);return d},function(e){clearTimeout(t);throw e})}
    if(c&&age<fresh)return Promise.resolve(c.d);
    if(c&&age<stale){net().catch(function(){});return Promise.resolve(c.d)}
    return net().catch(function(e){if(c)return c.d;throw e})};
  function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  function ended(o){return o.status==='open'&&/^\d{4}-\d{2}-\d{2}$/.test(o.deadline||'')&&o.deadline<today()?Object.assign({},o,{status:'ended'}):o}
  function rank(a,b){return (b.featured?1:0)-(a.featured?1:0)||String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))}
  function finish(d,live){H.live=live;H.opportunities=(d.opportunities||[]).map(ended).sort(rank);H.groups=d.groups||[];H.courses=d.courses||[];H.activities=d.activities||[];H.settings=d.settings||{};
    var l=H.settings.links||{};Object.keys(l).forEach(function(k){if(l[k]&&H.site)H.site.links[k]=l[k]})}
  /* force a network read (used when a shared link points at something the cached copy does not have yet) */
  H.fetchFresh=function(){return H.cached('/api/public','public',0,0,5000).then(function(d){finish(d,true)})};
  H.ready=new Promise(function(done){
    var fb=Object.assign({opportunities:staticOpps},H.fallbackExtra||{});
    if(location.protocol==='file:'){finish(fb,false);return done()}
    H.cached('/api/public','public',30000,300000,5000).then(function(d){finish(d,true)}).catch(function(){finish(fb,false)}).then(function(){done()});
  });
})();
