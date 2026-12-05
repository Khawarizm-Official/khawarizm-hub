'use strict';
/* Server-side validation/sanitizing driven by shared/schema.js. Unknown keys are dropped. */
const { fail } = require('./http');
const URL_OK = /^(https?:\/\/\S+|mailto:\S+|\/\S*|#\S*)?$/;
function one(f, v) {
  switch (f.type) {
    case 'bool':
      return v === true || v === 'true' || v === 'on' || v === 1;
    case 'number': {
      const n = parseInt(v, 10);
      if (v === '' || v == null || isNaN(n)) return f.def || 0;
      return Math.max(f.min || 0, Math.min(f.max || 9999, n));
    }
    case 'select':
      if (!Object.prototype.hasOwnProperty.call(f.options, v)) throw 'قيمة غير صالحة';
      return v;
    case 'lines': {
      const a = Array.isArray(v) ? v : String(v == null ? '' : v).split(/\r?\n/);
      const o = a
        .map((x) => String(x).trim())
        .filter(Boolean)
        .slice(0, f.maxItems || 12);
      if (o.some((x) => x.length > (f.max || 240))) throw 'سطر طويل جدًا';
      return o;
    }
    case 'url': {
      const s = String(v == null ? '' : v).trim();
      if (s.length > 600 || !URL_OK.test(s)) throw 'رابط غير صالح (لازم يبدأ بـ https://)';
      return s;
    }
    case 'date': {
      const s = String(v == null ? '' : v).trim();
      if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw 'تاريخ غير صالح';
      return s;
    }
    default: {
      const s = String(v == null ? '' : v).trim();
      if (s.length > (f.max || 200)) throw 'النص طويل (الحد ' + (f.max || 200) + ')';
      return s;
    }
  }
}
function clean(fields, input, opt) {
  const partial = opt && opt.partial,
    out = {},
    err = {};
  input = input && typeof input === 'object' ? input : {};
  for (const f of fields) {
    if (f.readonly) continue;
    let v = input[f.k];
    if (v === undefined) {
      if (partial) continue;
      v = f.def !== undefined ? f.def : f.type === 'bool' ? false : f.type === 'lines' ? [] : '';
    }
    if (f.required && (v === '' || v == null || (Array.isArray(v) && !v.length))) {
      err[f.k] = 'مطلوب';
      continue;
    }
    try {
      out[f.k] = one(f, v);
    } catch (m) {
      if (typeof m !== 'string') throw m;
      err[f.k] = m;
    }
  }
  if (Object.keys(err).length) throw fail(422, 'validation', 'بيانات غير صالحة', { fields: err });
  return out;
}
module.exports = { clean };
