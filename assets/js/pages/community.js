/* Suggestion form: posts to /api/suggestions, then shows the success page. Without a server it falls back to the plain GET form. */
(function(){var f=document.getElementById('suggest-form');if(!f)return;var el=f.elements,msg=f.querySelector('[data-form-msg]'),btn=f.querySelector('button[type=submit]');
f.addEventListener('submit',function(e){if(location.protocol==='file:')return;e.preventDefault();msg.textContent='';btn.disabled=true;
  var kind=f.querySelector('input[name=kind]:checked');
  fetch('/api/suggestions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:el.name.value,kind:kind?kind.value:'idea',text:el.text.value,website:el.website.value})})
  .then(function(r){return r.json().then(function(j){return[r.ok,j]})}).then(function(x){if(x[0]){location.href='suggestion-sent.html';return}
    msg.textContent=(x[1]&&((x[1].fields&&x[1].fields.text)||x[1].message))||'حصلت مشكلة، جرّب تاني.';btn.disabled=false}).catch(function(){msg.textContent='مفيش اتصال، جرّب تاني.';btn.disabled=false});});})();
