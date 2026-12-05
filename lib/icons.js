/* Icon registry. Hand-drawn stroke icons, 24x24 unless an entry gives its own viewBox. Add icons here, nowhere else.
   UMD: the public React site imports { icons }, the legacy admin bundle reads window.HUB.icon. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.HUB = root.HUB || {};
    root.HUB.icons = api.icons;
    root.HUB.icon = api.icon;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  var icons = {
    "wa": "<path d=\"M3.5 20.5l1.4-4.3A8.5 8.5 0 1 1 8 19.3z\"/><path d=\"M9.2 8.6c0 3 2.4 5.7 5.6 6.4l1.2-1.5-2-1-.9.8c-1-.5-1.8-1.3-2.3-2.3l.8-.9-1-2z\"/>",
    "li": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><path d=\"M8 10.5V16M8 7.6v.01M12 16v-5.5M12 12.8c0-1.6 1-2.5 2.3-2.5S16.5 11.2 16.5 12.8V16\"/>",
    "yt": "<rect x=\"2.5\" y=\"5.5\" width=\"19\" height=\"13\" rx=\"4\"/><path d=\"M10 9.2v5.6l4.8-2.8z\"/>",
    "fb": "<path d=\"M14 8h2.5V4.5H14c-2.2 0-3.5 1.5-3.5 3.7V10H8v3.5h2.5V20H14v-6.5h2.4L17 10h-3V8.6c0-.4.3-.6.6-.6z\"/>",
    "tg": "<path d=\"M20.5 4.5L3.5 11l5.5 2 2 6 3-4 4 3z\"/><path d=\"M9 13l11.5-8.5\"/>",
    "ig": "<rect x=\"3.5\" y=\"3.5\" width=\"17\" height=\"17\" rx=\"5\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M17 7v.01\"/>",
    "tk": "<path d=\"M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5\"/><path d=\"M14 4c.4 2.3 1.8 3.8 4.5 4\"/>",
    "mail": "<rect x=\"3\" y=\"5.5\" width=\"18\" height=\"13\" rx=\"2.5\"/><path d=\"M3.5 7.5l8.5 6 8.5-6\"/>",
    "x": "<path d=\"M5 5l14 14M19 5L5 19\"/>",
    "cap": "<path d=\"M2.5 9L12 4.5 21.5 9 12 13.5z\"/><path d=\"M6.5 11v4.5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3V11M21.5 9v5\"/>",
    "trophy": "<path d=\"M8 4h8v5a4 4 0 0 1-8 0z\"/><path d=\"M8 6H4.5c0 3 1 4.5 3.5 5M16 6h3.5c0 3-1 4.5-3.5 5M12 13v4M8.5 20h7M10 17h4\"/>",
    "book": "<path d=\"M4 5.5c0-.5 2-1 4-1s4 .7 4 2v13c0-1.3-2-2-4-2s-4 .5-4 1z\"/><path d=\"M20 5.5c0-.5-2-1-4-1s-4 .7-4 2v13c0-1.3 2-2 4-2s4 .5 4 1z\"/>",
    "pencil": "<path d=\"M4 20l1-4L16.5 4.5l3 3L8 19z\"/><path d=\"M14.5 6.5l3 3\"/>",
    "code": "<path d=\"M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14\"/>",
    "clock": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>",
    "menu": "<path d=\"M4 7h16M4 12h16M4 17h16\"/>",
    "close": "<path d=\"M6 6l12 12M18 6L6 18\"/>",
    "search": "<circle cx=\"11\" cy=\"11\" r=\"6.5\"/><path d=\"M16 16l4.5 4.5\"/>",
    "check": "<path d=\"M4 12.5l5 5L20 6.5\"/>",
    "globe": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18\"/>",
    "users": "<circle cx=\"9\" cy=\"8\" r=\"3.2\"/><path d=\"M3 19c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5M16 5a3.2 3.2 0 0 1 0 6M17.5 14c2.2.6 3.5 2.4 3.5 5\"/>",
    "bell": "<path d=\"M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15z\"/><path d=\"M10 21h4\"/>",
    "bulb": "<path d=\"M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z\"/>",
    "question": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.01\"/>",
    "heart": "<path d=\"M12 20S4 15 4 9.5A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 8 1.5C20 15 12 20 12 20z\"/>",
    "bot": "<rect x=\"5\" y=\"8\" width=\"14\" height=\"11\" rx=\"3\"/><path d=\"M12 8V4.5M9 13v.01M15 13v.01M9.5 16.5h5M3 13v3M21 13v3\"/>",
    "arrow": {
      "vb": "0 0 64 40",
      "d": "<path d=\"M60 22C42 6 20 8 6 20M6 20L16 11M6 20L18 26\" class=\"draw-path\" pathLength=\"1\"/>"
    },
    "play": {
      "vb": "0 0 90 90",
      "d": "<circle cx=\"45\" cy=\"45\" r=\"38\" fill=\"#F0B323\" stroke-width=\"3\"/><path d=\"M38 28L38 62L66 45Z\" fill=\"#0B1F44\" stroke=\"none\"/>"
    }
  };

  function icon(name, o) {
    o = o || {};
    var i = icons[name];
    if (!i) return '';
    var vb = '0 0 24 24', d = i;
    if (typeof i === 'object') { vb = i.vb; d = i.d; }
    var s = o.size || 24;
    return '<svg width="' + s + '" height="' + s + '" viewBox="' + vb + '" fill="none" stroke="' + (o.color || '#0B1F44') + '" stroke-width="' + (o.stroke || 2) + '" stroke-linecap="round" stroke-linejoin="round" filter="url(#hub-rough-sm)" aria-hidden="true" focusable="false">' + d + '</svg>';
  }

  return { icons: icons, icon: icon };
});
