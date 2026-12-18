(function () {
  "use strict";
  const T = window.Trails, RR = window.RR, Board = window.TrailsBoard;
  const NET = RR.NETWORKS[RR.LIVE] || RR.NETWORKS.testnet;
  const $ = (id) => document.getElementById(id);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- links ----------
  document.querySelectorAll("[data-arena]").forEach((a) => {
    const net = a.dataset.net ? RR.NETWORKS[a.dataset.net] : NET;
    a.href = net.url + a.dataset.arena;
  });
  document.querySelectorAll("[data-href]").forEach((a) => {
    a.href = RR[a.dataset.href] + (a.dataset.path || "");
  });
  const mainLive = RR.LIVE === "mainnet";
  const pill = $("mainnet-pill"), foot = $("foot-mainnet");
  if (mainLive) {
    pill.href = foot.href = RR.NETWORKS.mainnet.url;
    pill.classList.add("net-live");
    pill.querySelector(".net-label").textContent = "Mainnet · live";
    foot.textContent = "Mainnet arena";
    const req = $("req-mainnet");
    req.className = "ok";
    req.innerHTML = 'Live on mainnet, same deployer key <a href="' + RR.NETWORKS.mainnet.url + '" target="_blank" rel="noopener">↗</a>';
  } else {
    pill.removeAttribute("href");
    pill.classList.add("net-soon");
    pill.querySelector(".net-label").textContent = "Mainnet · launching " + RR.MAINNET_DATE;
    foot.removeAttribute("href");
    foot.textContent = "Mainnet (" + RR.MAINNET_DATE + ")";
  }

  // ---------- helpers ----------
  const randSeed = () => {
    const a = new Uint32Array(2);
    crypto.getRandomValues(a);
    return (BigInt(a[0]) << 32n) | BigInt(a[1]);
  };
  const DIRNAME = ["up", "right", "down", "left"];
  function describe(m, nameA, nameB) {
    const n = m.length;
    if (m.result === T.WIN_A) return { who: 0, text: `${nameA} wins after ${n} turns` };
    if (m.result === T.WIN_B) return { who: 1, text: `${nameB} wins after ${n} turns` };
    if (n >= T.MAX_TURNS) return { who: -1, text: `Draw: both still moving after ${n} turns` };
    return { who: -1, text: `Draw: both crashed on turn ${n}` };
  }
  function crashNote(m, nameA, nameB) {
    const last = m.turns[m.turns.length - 1];
    if (!last) return "";
    const names = [nameA, nameB];
    const out = [];
    for (let s = 0; s < 2; s++) {
      if (!last.crash[s]) continue;
      const d = last.moves[s];
      out.push(d >= 0 && d <= 3 ? `${names[s]} drove ${DIRNAME[d]} into a wall` : `${names[s]} made an illegal move (${d})`);
    }
    return out.join(" · ");
  }

  // A player animates a match on a board, turn by turn.
  class Player {
    constructor(board, opts) {
      this.board = board;
      this.speed = opts.speed || 6; // turns per second
      this.onTick = opts.onTick || (() => {});
      this.onEnd = opts.onEnd || (() => {});
      this.playing = false;
      this.raf = 0;
    }
    load(match) { this.board.load(match); this.onTick(0); }
    play() {
      if (!this.board.match) return;
      if (this.board.t >= this.board.match.turns.length) this.board.t = 0;
      if (reduced) { this.seek(this.board.match.turns.length); this.onEnd(); return; }
      this.playing = true;
      let last = performance.now();
      const loop = (now) => {
        if (!this.playing) return;
        const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
        last = now;
        const m = this.board.match;
        this.board.t = Math.min(m.turns.length, this.board.t + dt * this.speed);
        this.board.draw();
        this.onTick(this.board.t);
        if (this.board.t >= m.turns.length) { this.playing = false; this.onEnd(); return; }
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }
    pause() { this.playing = false; cancelAnimationFrame(this.raf); }
    seek(t) { this.pause(); this.board.t = t; this.board.draw(); this.onTick(t); }
  }

  // ---------- hero: an endless stream of house matches ----------
  const heroBoard = new Board($("hero-canvas"));
  const heroNames = ["flood", "hunter", "turtle", "hugger"];
  let heroTimer = 0;
  const hero = new Player(heroBoard, {
    speed: 7,
    onTick: (t) => {
      const m = heroBoard.match;
      if (t >= m.turns.length) {
        const r = describe(m, $("hero-a").textContent, $("hero-b").textContent);
        $("hero-status").innerHTML = '<span class="res res-' + r.who + '">' + r.text + "</span>";
      } else {
        $("hero-status").textContent = "Turn " + Math.floor(t) + " · " + (heroLabel || "live in your browser").toLowerCase().replace(/^match/, "match");
      }
    },
    onEnd: () => { clearTimeout(heroTimer); heroTimer = setTimeout(nextHero, 2800); },
  });
  const heroChain = []; // on-chain matches worth replaying, filled by the live section
  let heroTurn = 0, heroLabel = "";
  function nextHero() {
    clearTimeout(heroTimer);
    let a, b, m;
    if (heroChain.length && heroTurn++ % 2 === 0) {
      const c = heroChain[(heroTurn >> 1) % heroChain.length];
      $("hero-a").textContent = c.a;
      $("hero-b").textContent = c.b;
      heroLabel = "Match #" + c.id + ", replayed from the chain";
      hero.load(T.replay(T.parseSeed36(c.seed), c.moves));
      hero.play();
      return;
    }
    heroLabel = "Live in your browser";
    for (let tries = 0; tries < 12; tries++) {
      a = heroNames[Math.floor(Math.random() * heroNames.length)];
      do { b = heroNames[Math.floor(Math.random() * heroNames.length)]; } while (b === a);
      m = T.play(randSeed(), T.HOUSE[a].make(), T.HOUSE[b].make());
      if (m.length >= 22 && m.result !== T.DRAW) break;
    }
    $("hero-a").textContent = a;
    $("hero-b").textContent = b;
    hero.load(m);
    hero.play();
  }
  $("hero-next").addEventListener("click", nextHero);
  nextHero();

  // ---------- arena ----------
  const settings = { style: 0, risk: 5, turn: 0 };
  const FIGHTERS = {
    you: { label: "your bot", make: () => T.tuned(settings), blurb: () => "Your no-code bot: " + settingsText() + "." },
    flood: { label: "flood", ...T.HOUSE.flood },
    hunter: { label: "hunter", ...T.HOUSE.hunter },
    turtle: { label: "turtle", ...T.HOUSE.turtle },
    hugger: { label: "hugger", ...T.HOUSE.hugger },
    rookie: { label: "rookie", ...T.HOUSE.rookie },
    liar: { label: "liar (test bot)", make: T.liar, blurb: "A referee test bot: it plays two normal moves, then answers with direction 42, which doesn\x27t exist." },
  };
  const selA = $("ar-a"), selB = $("ar-b");
  for (const [k, f] of Object.entries(FIGHTERS)) {
    selA.add(new Option(f.label, k));
    selB.add(new Option(f.label, k));
  }
  selA.value = "you"; selB.value = "flood";

  function settingsText() {
    let s = T.STYLES[settings.style] + ", risk " + settings.risk;
    if (settings.turn === 1) s += ", turns left";
    if (settings.turn === 2) s += ", turns right";
    return s;
  }
  const STYLE_DESC = [
    "Balanced keeps the most room to move, with no strong preference.",
    "Aggressive chases the opponent to cut it off. Higher risk chases harder.",
    "Cautious keeps away from the opponent and guards its own space.",
    "Hugger follows walls and packs its trail tightly.",
  ];
  function nameOf(k) { return k === "you" ? (($("bd-name").value || "").trim() || "you") : k; }

  const arenaBoard = new Board($("arena-canvas"));
  const scrub = $("ar-scrub");
  let current = null;
  const arena = new Player(arenaBoard, {
    speed: 6,
    onTick: (t) => {
      const m = arenaBoard.match;
      scrub.value = Math.floor(t);
      $("ar-turn").textContent = Math.floor(t) + " / " + m.turns.length;
      $("ar-play").textContent = arena.playing ? "❚❚" : "▶";
      if (t >= m.turns.length) showResult(); else $("ar-result").innerHTML = "&nbsp;";
    },
    onEnd: () => { $("ar-play").textContent = "▶"; },
  });
  function showResult() {
    const a = nameOf(current.a), b = nameOf(current.b);
    const c = current.chain;
    if (c && c.how === "timeout") {
      const w = c.result === T.WIN_A ? 0 : 1;
      $("ar-result").innerHTML = '<span class="res res-' + w + '">' + [a, b][w] + " wins (" + [b, a][w] + " timed out)</span>";
      return;
    }
    const r = describe(current.m, a, b);
    const note = crashNote(current.m, a, b);
    $("ar-result").innerHTML = '<span class="res res-' + r.who + '">' + r.text + "</span>" + (note ? '<span class="crash-note">' + note + "</span>" : "");
  }
  function runMatch(seed, autoplay = true) {
    const a = selA.value, b = selB.value;
    const m = T.play(seed, FIGHTERS[a].make(), FIGHTERS[b].make());
    current = { a, b, m, seed };
    $("ar-name-a").textContent = nameOf(a);
    $("ar-name-b").textContent = nameOf(b);
    scrub.max = m.turns.length;
    $("ar-replay").textContent = m.replay;
    $("ar-bytes").textContent = m.replay.length + " bytes of moves";
    $("ar-seed").textContent = "seed " + m.seed.toString(36);
    $("ar-chain").hidden = true;
    arena.load(m);
    if (autoplay) arena.play();
  }
  // Show a match the chain stored, rebuilt from its seed and moves. When both
  // bots are ones this page can run, re-play them too and compare.
  function showChainMatch(c) {
    const m = T.replay(T.parseSeed36(c.seed), c.moves);
    current = { a: c.a, b: c.b, m, seed: m.seed, chain: c };
    $("ar-name-a").textContent = c.a;
    $("ar-name-b").textContent = c.b;
    scrub.max = m.turns.length;
    $("ar-replay").textContent = c.moves || "(no moves: settled by timeout)";
    $("ar-bytes").textContent = c.moves.length + " bytes of moves";
    $("ar-seed").textContent = "seed " + c.seed;
    let note = "On-chain match #" + c.id + " · block " + c.height.toLocaleString("en-US") + ". Rebuilt here from the seed and moves the chain stored.";
    const runnable = (n) => FIGHTERS[n] && n !== "you";
    if (c.how === "timeout") note += " Settled by timeout: " + (c.result === T.WIN_A ? c.b : c.a) + " never moved, and the referee gave the win to its opponent.";
    else if (runnable(c.a) && runnable(c.b) && c.moves) {
      const again = T.play(m.seed, FIGHTERS[c.a].make(), FIGHTERS[c.b].make());
      note += again.replay === c.moves
        ? ' <b class="ok">✓ Verified:</b> this page re-ran both bots from the seed and got the same moves, letter for letter.'
        : " This page's bots played it differently, so one of them has changed since.";
    }
    $("ar-chain").innerHTML = note;
    $("ar-chain").hidden = false;
    arena.load(m);
    arena.play();
    goTo("arena");
  }
  function updateBlurb() {
    const fa = FIGHTERS[selA.value], fb = FIGHTERS[selB.value];
    const bl = (f) => (typeof f.blurb === "function" ? f.blurb() : f.blurb);
    $("ar-blurb").innerHTML = '<span class="ca">' + fa.label + "</span>: " + bl(fa) + "<br>" + '<span class="cb">' + fb.label + "</span>: " + bl(fb);
    // "you" is your own bot once it has a valid name (put it on the ladder first).
    const ladderBot = (k) => k !== "liar" && (k !== "you" || !nameProblem(($("bd-name").value || "").trim()));
    $("rated-block").hidden = !(ladderBot(selA.value) && ladderBot(selB.value) && selA.value !== selB.value);
  }
  [selA, selB].forEach((s) => s.addEventListener("change", () => {
    if (selA.value === selB.value) (s === selA ? selB : selA).value = s.value === "flood" ? "hunter" : "flood";
    updateBlurb();
    runMatch(current ? current.seed : randSeed());
  }));
  $("ar-run").addEventListener("click", () => runMatch(randSeed()));
  $("ar-play").addEventListener("click", () => (arena.playing ? arena.pause() : arena.play(), $("ar-play").textContent = arena.playing ? "❚❚" : "▶"));
  $("ar-back").addEventListener("click", () => arena.seek(Math.max(0, Math.ceil(arenaBoard.t) - 1)));
  $("ar-fwd").addEventListener("click", () => arena.seek(Math.min(current.m.turns.length, Math.floor(arenaBoard.t) + 1)));
  scrub.addEventListener("input", () => arena.seek(+scrub.value));

  // builder
  function seg(id, key) {
    const root = $(id);
    root.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      root.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      settings[key] = +b.dataset.v;
      onSettings();
    }));
  }
  seg("bd-style", "style");
  seg("bd-turn", "turn");
  $("bd-risk").addEventListener("input", (e) => { settings.risk = +e.target.value; $("bd-risk-v").textContent = settings.risk; onSettings(); });
  let settingsTimer = 0;
  function onSettings() {
    $("bd-desc").textContent = STYLE_DESC[settings.style];
    updateDeployLink();
    updateBlurb();
    $("gauntlet").hidden = true;
    clearTimeout(settingsTimer);
    if (selA.value === "you" || selB.value === "you") settingsTimer = setTimeout(() => runMatch(current.seed), 250);
  }

  // ---------- gauntlet ----------
  $("ar-gauntlet").addEventListener("click", () => {
    const box = $("gauntlet");
    box.hidden = false;
    box.innerHTML = '<p class="tiny">Running 200 matches…</p>';
    setTimeout(() => {
      const opps = ["flood", "hunter", "turtle", "hugger", "rookie"];
      const rows = [];
      let tw = 0, tl = 0, td = 0;
      const seeds = Array.from({ length: 20 }, (_, i) => BigInt(i + 1) * 0x9e3779b97f4a7c15n + 0x2545f491n);
      for (const o of opps) {
        let w = 0, l = 0, d = 0, lossS = null, winS = null;
        for (const seed of seeds) {
          for (const side of [0, 1]) {
            const me = T.tuned(settings), them = T.HOUSE[o].make();
            const m = side === 0 ? T.play(seed, me, them) : T.play(seed, them, me);
            const mine = side === 0 ? T.WIN_A : T.WIN_B, theirs = side === 0 ? T.WIN_B : T.WIN_A;
            if (m.result === mine) { w++; if (!winS) winS = { seed, side, win: true }; }
            else if (m.result === theirs) { l++; if (!lossS) lossS = { seed, side }; }
            else d++;
          }
        }
        const sample = lossS || winS;
        tw += w; tl += l; td += d;
        rows.push({ o, w, l, d, sample });
      }
      const pts = tw * 3 + td;
      let html = '<table class="g-table"><thead><tr><th>vs</th><th>W</th><th>L</th><th>D</th><th></th><th></th></tr></thead><tbody>';
      for (const r of rows) {
        const n = r.w + r.l + r.d;
        html += `<tr><td>${r.o}</td><td>${r.w}</td><td>${r.l}</td><td>${r.d}</td><td class="g-bar"><span class="gw" style="width:${(r.w / n) * 100}%"></span><span class="gd" style="width:${(r.d / n) * 100}%"></span><span class="gl" style="width:${(r.l / n) * 100}%"></span></td>` +
          `<td>${r.sample ? `<button class="link-btn" data-o="${r.o}" data-seed="${r.sample.seed}" data-side="${r.sample.side}" type="button">${r.sample.win ? "watch a win" : "watch a loss"}</button>` : ""}</td></tr>`;
      }
      html += `</tbody></table><p class="g-sum"><b>${tw}-${tl}-${td}</b> · ${pts} points from 200 matches · ${verdict(tw, tl)}</p>`;
      box.innerHTML = html;
      box.querySelectorAll("button[data-o]").forEach((b) => b.addEventListener("click", () => {
        const side = +b.dataset.side;
        selA.value = side === 0 ? "you" : b.dataset.o;
        selB.value = side === 0 ? b.dataset.o : "you";
        updateBlurb();
        runMatch(BigInt(b.dataset.seed));
        goTo("arena");
      }));
    }, 30);
  });
  function verdict(w, l) {
    const r = w / Math.max(1, w + l);
    if (r > 0.7) return "this one's a contender. Put it on the ladder.";
    if (r > 0.5) return "solid. A few tweaks could make it a threat.";
    if (r > 0.3) return "it can win, but flood will eat it. Try another style.";
    return "back to the workshop: try a different style or risk.";
  }

  // ---------- deploy (gnoweb fallback link) ----------
  const nameInput = $("bd-name");
  function nameProblem(n) {
    if (n.length < 3 || n.length > 20) return "A bot name needs 3 to 20 characters.";
    if (!/^[a-z0-9-]+$/.test(n)) return "A bot name can only use a-z, 0-9 and -.";
    if (T.HOUSE[n] || ["crasher", "looper", "liar", "cheater"].includes(n)) return n + " is a house bot. Pick another name.";
    return "";
  }
  function callArgs() {
    return {
      name: nameInput.value.trim(),
      style: T.STYLES[settings.style],
      risk: String(settings.risk),
      turn: ["none", "left", "right"][settings.turn],
    };
  }
  function updateDeployLink() {
    const a = callArgs();
    const q = Object.entries(a).map(([k, v]) => k + "=" + encodeURIComponent(v || "")).join("&");
    $("bd-deploy").href = NET.url + "$help&func=CreateBot&" + q;
  }
  nameInput.addEventListener("input", () => {
    nameInput.value = nameInput.value.toLowerCase();
    const p = nameInput.value ? nameProblem(nameInput.value) : "";
    $("bd-name-hint").classList.toggle("bad", !!p);
    if (p) $("bd-name-hint").textContent = p;
    else $("bd-name-hint").innerHTML = "3 to 20 characters: a-z, 0-9 and -. One signature calls the arena's <code>CreateBot</code> with these settings, and your bot joins the ladder at Elo 1200.";
    updateDeployLink();
    if (selA.value === "you") $("ar-name-a").textContent = nameOf("you");
    if (selB.value === "you") $("ar-name-b").textContent = nameOf("you");
    updateBlurb();
  });

  // ---------- Adena wallet ----------
  const wallet = { address: "", chainId: "" };
  const short = (a) => a.slice(0, 7) + "…" + a.slice(-4);
  function toast(html, kind = "info", ms = 7000) {
    const t = $("toast");
    t.className = "toast toast-" + kind;
    t.innerHTML = html + '<button class="toast-x" type="button" aria-label="Close">×</button>';
    t.hidden = false;
    t.querySelector(".toast-x").onclick = () => (t.hidden = true);
    clearTimeout(toast.timer);
    if (ms) toast.timer = setTimeout(() => (t.hidden = true), ms);
  }
  function renderWallet() {
    const btn = $("wallet-btn");
    btn.classList.toggle("connected", !!wallet.address);
    const lbl = $("wallet-label");
    lbl.textContent = wallet.address ? short(wallet.address) : "Connect Adena";
    if (wallet.address) { const n = document.createElement("span"); n.className = "wl-net"; n.textContent = " · " + NET.label; lbl.appendChild(n); }
    if (!wallet.address) closeWalletMenu();
    $("bd-sign").textContent = wallet.address ? "Create bot · sign" : "Connect & create bot";
  }
  async function connect() {
    const adena = window.adena;
    if (!adena) {
      toast('Adena isn\'t installed in this browser. <a href="' + RR.ADENA + '" target="_blank" rel="noopener">Get Adena ↗</a>, then reload this page. Watching and the arena above work without it.', "warn", 0);
      return false;
    }
    try {
      await adena.AddEstablish("Realm Rumble");
      let acct = await adena.GetAccount();
      if (!acct || acct.status !== "success") {
        toast("Adena didn't share an account. Unlock Adena and try again.", "warn");
        return false;
      }
      if (acct.data.chainId !== NET.chainId) {
        let sw = await adena.SwitchNetwork(NET.chainId);
        if (!sw || sw.status !== "success") {
          await adena.AddNetwork({ chainId: NET.chainId, chainName: NET.chainName, rpcUrl: NET.rpc });
          sw = await adena.SwitchNetwork(NET.chainId);
        }
        acct = await adena.GetAccount();
        if (acct.data.chainId !== NET.chainId) {
          toast("Switch Adena to <b>" + NET.chainName + "</b> (" + NET.chainId + ") and try again.", "warn", 0);
          return false;
        }
      }
      wallet.address = acct.data.address;
      wallet.chainId = acct.data.chainId;
      wallet.off = false;
      renderWallet();
      if (adena.On) {
        try {
          adena.On("changedAccount", (a) => { if (wallet.off) return; wallet.address = typeof a === "string" ? a : ""; renderWallet(); });
          adena.On("changedNetwork", (c) => { if (wallet.off) return; if (c !== NET.chainId) { wallet.address = ""; renderWallet(); } });
        } catch (e) { /* older Adena */ }
      }
      return true;
    } catch (e) {
      toast("Couldn't connect to Adena: " + esc(e && e.message ? e.message : String(e)), "warn");
      return false;
    }
  }
  async function call(func, args, gasWanted, gasFee) {
    if (!wallet.address && !(await connect())) return null;
    toast("Check Adena to sign <code>" + func + "</code>…", "info", 0);
    try {
      const res = await window.adena.DoContract({
        messages: [{ type: "/vm.m_call", value: { caller: wallet.address, send: "", pkg_path: RR.PKG_PATH, func, args } }],
        gasFee,
        gasWanted,
      });
      if (res && res.status === "success") return res;
      const why = (res && (res.message || (res.data && (res.data.message || res.data.log)))) || "the transaction didn't go through";
      toast("Not signed: " + esc(cleanErr(why)), "warn", 0);
    } catch (e) {
      toast("Not signed: " + esc(cleanErr(e && e.message ? e.message : String(e))), "warn", 0);
    }
    return null;
  }
  function cleanErr(s) {
    const m = /panic: ([^\n]+)/.exec(s) || /msg: ([^\n]+)/.exec(s);
    return (m ? m[1] : s).slice(0, 220);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

  // connected: the button opens a small menu with the address and Disconnect.
  // Adena has no "log out" call for websites, so Disconnect makes this page
  // forget the wallet; it asks again before the next signature.
  function closeWalletMenu() {
    $("wallet-menu").hidden = true;
    $("wallet-btn").setAttribute("aria-expanded", "false");
  }
  function openWalletMenu() {
    $("wm-addr").textContent = wallet.address;
    $("wm-net").textContent = NET.chainName + " (" + NET.chainId + ")";
    $("wallet-menu").hidden = false;
    $("wallet-btn").setAttribute("aria-expanded", "true");
  }
  $("wallet-btn").addEventListener("click", async (e) => {
    e.stopPropagation();
    if (wallet.address) { $("wallet-menu").hidden ? openWalletMenu() : closeWalletMenu(); return; }
    if (await connect()) toast("Connected to Adena on " + NET.chainName + ". You can create a bot and sign rated matches from this page. Click your address at the top to disconnect.", "ok");
  });
  $("wallet-menu").addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", closeWalletMenu);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeWalletMenu(); });
  $("wm-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(wallet.address); $("wm-copy").textContent = "Copied ✓"; }
    catch (err) { $("wm-copy").textContent = "Couldn't copy"; }
    setTimeout(() => ($("wm-copy").textContent = "Copy address"), 1500);
  });
  $("wm-off").addEventListener("click", () => {
    wallet.address = "";
    wallet.chainId = "";
    wallet.off = true;
    renderWallet();
    toast("Disconnected. This page won't use your wallet until you click <b>Connect Adena</b> again. To remove the site from Adena completely, open Adena's settings and remove it from the connected sites list.", "info", 10000);
  });
  $("bd-sign").addEventListener("click", async () => {
    const a = callArgs();
    const p = nameProblem(a.name);
    if (p) { $("bd-name-hint").textContent = p; $("bd-name-hint").classList.add("bad"); nameInput.focus(); return; }
    const res = await call("CreateBot", [a.name, a.style, a.risk, a.turn], 50000000, 1000000);
    if (res) {
      const url = NET.url + ":bot/" + a.name;
      toast("🎉 <b>" + esc(a.name) + "</b> is on the ladder at Elo 1200. <a href=\"" + url + "\" target=\"_blank\" rel=\"noopener\">See its page ↗</a><br>Next: press <b>Sign a rated match</b> just below to play it.", "ok", 0);
      try { localStorage.setItem("rr-mybot", a.name); } catch (e) { /* private mode */ }
      if (selA.value !== "you" && selB.value !== "you") selA.value = "you";
      updateBlurb();
      $("rated-block").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    }
  });
  $("ar-rated").addEventListener("click", async () => {
    const a = nameOf(selA.value), b = nameOf(selB.value);
    const res = await call("Play", [a, b], 800000000, 2000000);
    if (res) toast("Rated match signed: <b>" + a + "</b> vs <b>" + b + "</b>. <a href=\"" + NET.url + "\" target=\"_blank\" rel=\"noopener\">See the result on the ladder ↗</a>", "ok", 0);
  });

  // ---------- referee demo ----------
  $("watch-liar").addEventListener("click", () => {
    selA.value = "hunter"; selB.value = "liar";
    updateBlurb();
    runMatch(randSeed());
    goTo("arena");
  });

  // ---------- trailer ----------
  const video = $("trailer-video"), cover = $("trailer-cover");
  cover.addEventListener("click", () => { cover.hidden = true; video.play(); });
  video.addEventListener("play", () => (cover.hidden = true));


  // ---------- live from the chain ----------
  const L = window.RRLive;
  const MEDAL = ["🥇", "🥈", "🥉"];
  const KIND = { code: "coded", tuned: "no-code", house: "no-code", test: "test" };
  function parseSettings(str) {
    const m = /^(\w+), risk (\d+)(?:, turns (left|right))?$/.exec(str || "");
    if (!m) return null;
    const style = T.STYLES.indexOf(m[1]);
    if (style < 0) return null;
    return { style, risk: +m[2], turn: m[3] === "left" ? 1 : m[3] === "right" ? 2 : 0 };
  }
  async function loadLive() {
    $("live-net").textContent = L.NET.chainName + " (" + L.NET.chainId + ")";
    try {
      const [h, lad, ms] = await Promise.all([L.height(), L.ladder(), L.matches(12)]);
      $("live-height").textContent = h.height.toLocaleString("en-US");
      $("live-bar").classList.add("on");
      const body = $("live-ladder").querySelector("tbody");
      body.innerHTML = lad.map((e, i) =>
        `<tr><td>${MEDAL[i] || i + 1}</td><td><a href="${L.NET.url}:bot/${encodeURIComponent(e.name)}" target="_blank" rel="noopener">${esc(e.name)}</a> <span class="kind kind-${esc(e.kind)}">${KIND[e.kind] || esc(e.kind)}</span>${e.settings ? `<span class="tiny set">${esc(e.settings)}</span>` : ""}</td><td>${esc(e.title)}</td><td><b>${e.elo}</b></td><td>${e.points}</td><td>${e.wins}-${e.losses}-${e.draws}</td></tr>`).join("");
      // live no-code bots join the arena's fighter list
      for (const e of lad) {
        const st = parseSettings(e.settings);
        if (!st || FIGHTERS[e.name]) continue;
        FIGHTERS[e.name] = { label: e.name + " (ladder)", make: () => T.tuned(st), blurb: "A player's no-code bot on the live ladder: " + e.settings + "." };
        selA.add(new Option(e.name + " (ladder)", e.name));
        selB.add(new Option(e.name + " (ladder)", e.name));
      }
      if (ms.length) $("live-count").textContent = String(ms[0].id + 1);
      const feed = $("live-matches");
      feed.innerHTML = ms.map((c, i) => {
        let res;
        if (c.how === "pending" || c.result === T.RUNNING) res = "in progress";
        else if (c.result === T.DRAW) res = "draw";
        else {
          const w = c.result === T.WIN_A ? c.a : c.b;
          res = c.how === "timeout" ? w + " wins on time" : w + " wins";
        }
        const wB = c.result === T.WIN_B, e = wB ? c.eloB : c.eloA, d = e[1] - e[0];
        const meta = c.how === "timeout" ? "settled by timeout" : c.moves.length + " turns" + (c.result === T.DRAW ? "" : " · " + (wB ? c.b : c.a) + " " + (d >= 0 ? "+" : "") + d + " Elo");
        return `<li><button type="button" class="feed-row" data-i="${i}"><span class="fid">#${c.id}</span><span class="fvs"><span class="ca">${esc(c.a)}</span> vs <span class="cb">${esc(c.b)}</span></span><span class="fres">${esc(res)}</span><span class="fmeta">${esc(meta)}</span></button></li>`;
      }).join("");
      feed.querySelectorAll(".feed-row").forEach((b) => b.addEventListener("click", () => showChainMatch(ms[+b.dataset.i])));
      // the hero alternates real on-chain matches with fresh ones
      heroChain.push(...ms.filter((c) => c.how === "" && c.moves.length >= 15));
      setInterval(async () => {
        try { $("live-height").textContent = (await L.height()).height.toLocaleString("en-US"); } catch (e) { /* keep the last height */ }
      }, 15000);
    } catch (e) {
      $("live-bar").classList.add("off");
      $("live-net").textContent = "Couldn't reach " + L.NET.chainName + " just now";
      $("live-ladder").querySelector("tbody").innerHTML = `<tr><td colspan="6" class="tiny">The node didn't answer (${esc(e.message)}). <a href="${L.NET.url}" target="_blank" rel="noopener">Open the ladder in gnoweb ↗</a></td></tr>`;
      $("live-matches").innerHTML = "";
    }
  }
  loadLive();

  // ---------- duel: a person against a house bot ----------
  const duelBoard = new Board($("duel-canvas"));
  const SPEEDS = [[380, "relaxed"], [270, "normal"], [190, "fast"]];
  const duel = { opp: "rookie", tick: 270, g: null, bot: null, dir: T.RIGHT, queue: [], m: null, timer: 0, raf: 0, last: 0, on: false };
  let record = {};
  try { record = JSON.parse(localStorage.getItem("rr-duel") || "{}"); } catch (e) { record = {}; }
  function renderRecord() {
    const opps = ["rookie", "hugger", "hunter", "turtle", "flood"];
    $("duel-record").innerHTML = opps.map((o) => {
      const r = record[o] || [0, 0, 0];
      return `<div class="rec"><b>${o}</b><span class="rw">${r[0]}W</span><span class="rl">${r[1]}L</span><span class="rd">${r[2]}D</span></div>`;
    }).join("");
  }
  $("duel-rivals").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    if (duel.on) return;
    $("duel-rivals").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    duel.opp = b.dataset.b;
    $("duel-opp-name").textContent = duel.opp;
    resetDuel();
  }));
  $("duel-speed").addEventListener("input", (e) => {
    const [ms, label] = SPEEDS[+e.target.value];
    duel.tick = ms;
    $("duel-speed-v").textContent = label;
  });
  function resetDuel() {
    duel.g = new T.Game(randSeed());
    duel.m = { seed: duel.g.seed, start: duel.g.cells.slice(), starts: [duel.g.pos[0].slice(), duel.g.pos[1].slice()], turns: [], replay: "" };
    duelBoard.load(duel.m);
    $("duel-turn").textContent = "turn 0";
  }
  function steer(d) {
    if (!duel.on) return;
    const last = duel.queue.length ? duel.queue[duel.queue.length - 1] : duel.dir;
    if (d === last || duel.queue.length >= 2) return;
    duel.queue.push(d);
  }
  function startDuel() {
    resetDuel();
    duel.bot = T.HOUSE[duel.opp].make();
    duel.dir = T.RIGHT;
    duel.queue = [];
    $("duel-overlay").hidden = true;
    let n = 3;
    const count = $("duel-count") || Object.assign(document.createElement("div"), { id: "duel-count", className: "duel-count" });
    $("duel-canvas").parentNode.appendChild(count);
    count.hidden = false;
    count.textContent = n;
    const cd = setInterval(() => {
      n--;
      if (n > 0) { count.textContent = n; return; }
      clearInterval(cd);
      count.hidden = true;
      duel.on = true;
      duel.last = performance.now();
      duel.timer = setInterval(stepDuel, duel.tick);
      const draw = (now) => {
        if (!duel.m) return;
        duelBoard.t = Math.max(0, duel.m.turns.length - 1 + Math.min(1, (now - duel.last) / duel.tick));
        duelBoard.draw();
        if (duel.on) duel.raf = requestAnimationFrame(draw);
      };
      duel.raf = requestAnimationFrame(draw);
    }, 600);
  }
  function stepDuel() {
    const g = duel.g;
    if (duel.queue.length) duel.dir = duel.queue.shift();
    const a = duel.dir;
    let b;
    try { b = duel.bot.move(g.view(1)); } catch (e) { b = T.NOMOVE; }
    const crash = g.apply(a, b);
    duel.m.turns.push({ moves: [a, b], pos: [g.pos[0].slice(), g.pos[1].slice()], crash });
    duel.m.replay += String.fromCharCode(65 + a * 5 + (b >= 0 && b <= 3 ? b : 4));
    duel.last = performance.now();
    $("duel-turn").textContent = "turn " + g.turn;
    if (g.over()) endDuel();
  }
  function endDuel() {
    clearInterval(duel.timer);
    duel.on = false;
    cancelAnimationFrame(duel.raf);
    duelBoard.t = duel.m.turns.length;
    duelBoard.draw();
    const g = duel.g, r = record[duel.opp] || [0, 0, 0];
    let msg, sub;
    if (g.result === T.WIN_A) { r[0]++; msg = "You beat " + duel.opp + "!"; sub = duel.opp === "flood" ? "You beat the strongest house bot. Now teach a bot to do it." : "Try a harder rival."; }
    else if (g.result === T.WIN_B) { r[1]++; msg = duel.opp + " wins"; sub = "You crashed on turn " + g.turn + ". Bots never blink."; }
    else { r[2]++; msg = "Draw"; sub = g.turn >= T.MAX_TURNS ? "Both still moving after 60 turns." : "You crashed together."; }
    record[duel.opp] = r;
    try { localStorage.setItem("rr-duel", JSON.stringify(record)); } catch (e) { /* private mode */ }
    renderRecord();
    $("duel-msg").textContent = msg;
    $("duel-sub").textContent = sub + " Your match in the chain's format: " + duel.m.replay.length + " letters.";
    $("duel-start").textContent = "▶ Play again";
    $("duel-overlay").hidden = false;
  }
  $("duel-start").addEventListener("click", startDuel);
  const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
  document.addEventListener("keydown", (e) => {
    if (!duel.on || !(e.code in KEYS)) return;
    e.preventDefault();
    steer(KEYS[e.code]);
  });
  document.querySelectorAll(".pad button").forEach((b) => b.addEventListener("click", () => steer(+b.dataset.d)));
  let touch = null;
  const stage = $("duel-canvas");
  stage.addEventListener("touchstart", (e) => { touch = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
  stage.addEventListener("touchmove", (e) => { if (duel.on) e.preventDefault(); }, { passive: false });
  stage.addEventListener("touchend", (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
    touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  });
  resetDuel();
  renderRecord();

  // ---------- agents: fill in the package path ----------
  document.querySelectorAll(".pk").forEach((el) => (el.textContent = RR.PKG_PATH));

  // ---------- pages: each menu item shows its own page ----------
  // The site is one document; a page is the set of sections with the same
  // data-page. Links stay plain #ids (#arena, #trailer…), so every old link
  // still works: it opens the page that holds that section.
  const root = document.documentElement;
  const navBar = document.querySelector(".nav");
  const navH = () => navBar.getBoundingClientRect().height;
  const setNavH = () => root.style.setProperty("--nav-h", Math.ceil(navH()) + "px");
  setNavH();
  window.addEventListener("resize", setNavH);
  const PAGES = [
    ["home", "top", "Home"], ["live", "live", "Live ladder"], ["judges", "judges", "For judges"],
    ["duel", "duel", "Play vs a bot"], ["arena", "arena", "Arena"], ["how", "how", "How it works"],
    ["play", "play", "Get started"], ["referee", "referee", "Referee"], ["evidence", "evidence", "Evidence"],
  ];
  const parts = [...document.querySelectorAll("main [data-page]")];
  const baseTitle = document.title;
  let page = null;
  function pageOf(id) {
    if (!id || id === "top") return "home";
    const el = document.getElementById(id);
    const sec = el && el.closest("[data-page]");
    return sec ? sec.dataset.page : null;
  }
  function showPage(p) {
    if (p === page) return;
    page = p;
    let firstSeen = false;
    parts.forEach((el) => {
      el.hidden = el.dataset.page !== p;
      el.classList.toggle("page-first", !el.hidden && !firstSeen);
      if (!el.hidden) firstSeen = true;
    });
    const i = PAGES.findIndex((x) => x[0] === p);
    document.querySelectorAll("#nav-links a").forEach((a) => {
      const on = (pageOf(a.getAttribute("href").slice(1)) || "") === p;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    document.title = p === "home" ? baseTitle : PAGES[i][2] + " · Realm Rumble";
    // a pager at the bottom: back home, and on to the next page
    const pager = $("pager");
    if (p === "home") { pager.hidden = true; pager.innerHTML = ""; }
    else {
      const prev = PAGES[i - 1], next = PAGES[i + 1];
      pager.innerHTML =
        '<a class="pg pg-prev" href="#' + prev[1] + '">← ' + prev[2] + "</a>" +
        (next ? '<a class="pg pg-next" href="#' + next[1] + '">' + next[2] + " →</a>" : '<a class="pg pg-next" href="#top">Home →</a>');
      pager.hidden = false;
    }
    // boards drawn while hidden had no size: let them measure again
    requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }
  function landOn(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - navH();
    window.scrollTo({ top: Math.max(0, Math.ceil(y)), behavior: "auto" });
  }
  let settleTimer = null;
  function settle(id) {
    clearTimeout(settleTimer);
    let n = 0;
    const check = () => {
      const el = document.getElementById(id);
      if (!el) return;
      const off = el.getBoundingClientRect().top - navH();
      if (off > 0.5 || off < -2) landOn(id);
      if (++n < 6) settleTimer = setTimeout(check, 300);
    };
    settleTimer = setTimeout(check, 200);
  }
  const stopSettle = () => clearTimeout(settleTimer);
  window.addEventListener("wheel", stopSettle, { passive: true });
  window.addEventListener("touchstart", stopSettle, { passive: true });
  window.addEventListener("keydown", stopSettle);
  // open the page that holds #id; the top of the page, or the section itself
  // when it sits further down the page (like #trailer on the judges page)
  function goTo(id, push = true) {
    const p = pageOf(id);
    if (!p) return false;
    closeMenu();
    showPage(p);
    const first = parts.find((el) => el.dataset.page === p);
    const atTop = id === "top" || (first && first.id === id) || (p === "home" && id !== "pages");
    root.style.scrollBehavior = "auto";
    if (atTop) { window.scrollTo({ top: 0, behavior: "auto" }); stopSettle(); }
    else { landOn(id); settle(id); }
    requestAnimationFrame(() => { root.style.scrollBehavior = ""; });
    const want = id === "top" ? location.pathname + location.search : "#" + id;
    if (push && (id === "top" ? location.hash !== "" : location.hash !== "#" + id)) history.pushState(null, "", want);
    return true;
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    if (id && goTo(id)) e.preventDefault();
  });
  const fromHash = () => goTo(decodeURIComponent(location.hash.slice(1)) || "top", false);
  window.addEventListener("popstate", fromHash);
  window.addEventListener("hashchange", fromHash);
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  fromHash();
  if (location.hash.length > 1) window.addEventListener("load", () => fromHash());

  // phone menu: the same links, opened from the ☰ button
  function closeMenu() { navBar.classList.remove("menu-open"); $("menu-btn").setAttribute("aria-expanded", "false"); }
  $("menu-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const open = !navBar.classList.contains("menu-open");
    navBar.classList.toggle("menu-open", open);
    $("menu-btn").setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", (e) => { if (!e.target.closest("#nav-links")) closeMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

  // ---------- go ----------
  // Bring back the bot this browser put on the ladder, so it can play after a reload.
  try { const mine = localStorage.getItem("rr-mybot"); if (mine && !nameInput.value) nameInput.value = mine; } catch (e) { /* private mode */ }
  $("bd-desc").textContent = STYLE_DESC[0];
  updateBlurb();
  updateDeployLink();
  renderWallet();
  runMatch(randSeed(), false);
  arena.seek(0);
  // start the arena match when it scrolls into view
  if ("IntersectionObserver" in window) {
    let started = false;
    new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting && !started) { started = true; arena.play(); }
    }), { threshold: 0.4 }).observe($("arena-canvas"));
  }
  // pause the hero when it's off screen
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) { hero.pause(); clearTimeout(heroTimer); }
      else if (!hero.playing) { heroBoard.t >= heroBoard.match.turns.length ? nextHero() : hero.play(); }
    })).observe($("hero-canvas"));
  }
})();
