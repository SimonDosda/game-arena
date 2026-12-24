// Assemble index.html et sim.js en un seul fichier jouable : dist/naufrages.html
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
const tag = '<script src="sim.js"></script>', html = fs.readFileSync(at('index.html'), 'utf8');
if (!html.includes(tag)) throw Error('balise sim.js introuvable dans index.html');
fs.mkdirSync(at('dist'), { recursive: true });
fs.writeFileSync(at('dist/naufrages.html'), html.replace(tag, () => '<script>\n' + fs.readFileSync(at('sim.js'), 'utf8') + '</script>'));
console.log('dist/naufrages.html');
