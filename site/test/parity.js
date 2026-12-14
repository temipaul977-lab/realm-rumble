require(require('path').join(__dirname, '..', 'js', 'engine.js'));
const T = globalThis.Trails;
const mk = (n) => n === 'mine' ? T.tuned({style:3,risk:9,turn:0}) : T.HOUSE[n].make();
const names = ["flood","hunter","turtle","hugger","rookie","mine"];
const out = [];
for (let seed = 0n; seed < 40n; seed++) {
  const s = BigInt.asUintN(64, seed*0x9E3779B97F4A7C15n + 12345n);
  for (const a of names) for (const b of names) { if (a===b) continue;
    const m = T.play(s, mk(a), mk(b)); out.push(`${s} ${a} ${b} ${m.replay} ${m.result}`); }
}
console.log(out.join('\n'));
