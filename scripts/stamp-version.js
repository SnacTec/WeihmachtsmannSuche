// Übernimmt die Versionsnummer aus package.json in sw.js (Cache-Name), damit Handys neue Versionen laden.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const swPath = path.join(root, 'sw.js');
const sw = fs.readFileSync(swPath, 'utf8').replace(/const CACHE = '[^']*';/, `const CACHE = 'wmd-v${version}';`);
fs.writeFileSync(swPath, sw);
console.log('Version', version);
