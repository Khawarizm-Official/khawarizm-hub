/* Boot: inject the shared SVG filters (hand-drawn wobble), then wire data-link attributes to HUB.site.links. */
(function(){var H=window.HUB;
  var d=document.createElement('div');d.setAttribute('aria-hidden','true');d.style.cssText='position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML='<svg width="0" height="0"><filter id="hub-rough"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5"/></filter><filter id="hub-rough-sm"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="1" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.6"/></filter></svg>';
  document.body.insertBefore(d,document.body.firstChild);
  function wire(){document.querySelectorAll('[data-link]').forEach(function(a){var u=H.site.links[a.dataset.link];if(u)a.href=u})}
  H.wire=wire;wire();if(H.ready)H.ready.then(wire);
})();
