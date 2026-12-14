// Reads the arena's live state straight from a gno.land RPC node: no backend,
// no indexer. Every query is a read-only vm/qeval, the same call gnoweb and
// gnokey use, so nothing is signed and nothing costs gas.
(function () {
  "use strict";
  const RR = window.RR;
  const NET = RR.NETWORKS[RR.LIVE] || RR.NETWORKS.testnet;
  const RPC = NET.rpc.replace(/:443$/, "");

  const hex = (s) => "0x" + Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, "0")).join("");
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

  async function abci(path, data) {
    const url = RPC + "/abci_query?path=%22" + encodeURIComponent(path) + "%22&data=" + hex(data);
    const r = await fetch(url);
    if (!r.ok) throw new Error("RPC " + r.status);
    const j = await r.json();
    const res = j.result && j.result.response && j.result.response.ResponseBase;
    if (!res) throw new Error("bad RPC answer");
    if (res.Error) throw new Error(String(res.Error.value || "query failed").split("\n")[0]);
    return res.Data ? unb64(res.Data) : "";
  }

  // qeval answers look like ("text" string); this unwraps the Go string.
  async function evalString(expr) {
    const out = await abci("vm/qeval", RR.PKG_PATH + "." + expr);
    const m = /^\((".*") string\)$/s.exec(out.trim());
    if (!m) throw new Error("unexpected answer");
    return JSON.parse(m[1]);
  }

  // delta([2]int{0, n}) is the realm's own "+n" formatter; it doubles as
  // an int-to-string, since qeval can't import strconv.
  const n = (x) => `delta([2]int{0, ${x}})`;
  const LADDER = `func() string { s := ""; for _, e := range ladder() { st := ""; if e.Kind == KindTuned || e.Kind == KindHouse { st = e.Settings.String() }; s += e.Name + "|" + e.Kind + "|" + ${n("e.Elo")} + "|" + ${n("e.Points")} + "|" + ${n("e.Wins")} + "|" + ${n("e.Losses")} + "|" + ${n("e.Draw")} + "|" + ${n("e.Badges")} + "|" + Title(e.Elo) + "|" + e.Parent + "|" + st + "\\n" }; return s }()`;
  const MATCHES = (k) => `func() string { s := ""; for i := MatchCount() - 1; i >= 0 && i >= MatchCount()-${k}; i-- { s += ${n("i")} + "|" + pack(GetMatch(i)) + "\\n" }; return s }()`;
  const num = (s) => parseInt(String(s).replace(/^\+/, ""), 10) || 0;

  async function ladder() {
    const raw = await evalString(LADDER);
    return raw.split("\n").filter(Boolean).map((l) => {
      const f = l.split("|");
      return {
        name: f[0], kind: f[1], elo: num(f[2]), points: num(f[3]), wins: num(f[4]),
        losses: num(f[5]), draws: num(f[6]), badges: num(f[7]), title: f[8], parent: f[9], settings: f[10] || "",
      };
    });
  }

  // a|b|seed|moves|result|how|ea0|ea1|eb0|eb1|height|stepped
  async function matches(k = 12) {
    const raw = await evalString(MATCHES(k));
    return raw.split("\n").filter(Boolean).map((l) => {
      const f = l.split("|");
      return {
        id: num(f[0]), a: f[1], b: f[2], seed: f[3], moves: f[4], result: num(f[5]), how: f[6],
        eloA: [num(f[7]), num(f[8])], eloB: [num(f[9]), num(f[10])], height: num(f[11]), stepped: f[12] === "1",
      };
    });
  }

  async function height() {
    const r = await fetch(RPC + "/status");
    const j = await r.json();
    return { height: +j.result.sync_info.latest_block_height, chainId: j.result.node_info.network };
  }

  window.RRLive = { NET, RPC, abci, evalString, ladder, matches, height };
})();
