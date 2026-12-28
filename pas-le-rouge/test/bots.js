// Parties entre robots (pince double pour tous, caisse pleine), pour régler la difficulté : node test/bots.js 200 (parties par case, bombes jouées en parallèle), ajouter « sans » pour vider la caisse
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), os = require('os');
require('../sim.js'); const S = Sim, N = +process.argv[2] || 200, BOX = process.argv[3] === 'sans' ? [] : Object.keys(S.GEAR).filter(g => g !== 'pince');
function run({ level, N }) {
  const row = { bombe: S.LEVELS[level].name };
  for (const n of [2, 3, 4, 5]) {
    let won = 0; const why = {};
    for (let seed = 1; seed <= N; seed++) {
      const s = S.create(seed * 7919 + level, level, Array(n).fill('pince'), BOX); let k = 0;
      while (s.phase === 'hint' || s.phase === 'play') {
        const p = s.phase === 'hint' ? s.hinted.indexOf(false) : s.turn, a = S.bot(S.view(s, p)), err = S.act(s, p, a);
        if (err || ++k > 300) throw Error(`robot bloqué : ${err} ${JSON.stringify(a)} bombe ${level} graine ${seed}`);
      }
      if (s.phase === 'won') won++; else why[s.why] = (why[s.why] || 0) + 1;
    }
    row[n + ' joueurs'] = Math.round(won / N * 100) + ' % ' + Object.entries(why).map(([k, v]) => k + ':' + v).join(' ');
  }
  return row;
}
if (!isMainThread) parentPort.postMessage(run(workerData));
else {
  const todo = S.LEVELS.map((_, i) => i).reverse(), rows = []; // les plus longues d'abord
  const next = () => { if (!todo.length) return; const level = todo.shift(); return new Promise((ok, ko) => new Worker(__filename, { argv: process.argv.slice(2), workerData: { level, N } }).on('message', r => { rows[level] = r; ok() }).on('error', ko)).then(next) };
  Promise.all(Array.from({ length: Math.max(1, Math.min(6, os.availableParallelism() - 1)) }, next)).then(() => console.table(rows));
}
