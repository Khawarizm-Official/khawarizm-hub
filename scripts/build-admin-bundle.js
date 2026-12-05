'use strict';
/* Builds public/legacy/admin-bundle.js from the shared schema + icon registry + the admin app.
   The admin stays the exact vanilla app from the old project (noindex); only the public site was moved to React. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const files = [
  'lib/schema.js',
  'lib/icons.js',
  'legacy/admin/admin.js'
];

const parts = files.map((f) => '/* ' + f + ' */\n' + fs.readFileSync(path.join(root, f), 'utf8'));
const outDir = path.join(root, 'public', 'legacy');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'admin-bundle.js'), parts.join('\n;\n'));
console.log('admin bundle: public/legacy/admin-bundle.js');
