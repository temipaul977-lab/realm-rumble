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
        $("hero-status").textContent = "Turn " + Math.floor(t) + " · live in your browser";
      }
    },
    onEnd: () => { clearTimeout(heroTimer); heroTimer = setTimeout(nextHero, 2800); },
  });
  function nextHero() {
    clearTimeout(heroTimer);
    let a, b, m;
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
    liar: { label: "liar (test bot)", make: T.liar, blurb: "A referee test bot: it always answers with direction 7, which doesn't exist." },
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
    arena.load(m);
    if (autoplay) arena.play();
  }
  function updateBlurb() {
    const fa = FIGHTERS[selA.value], fb = FIGHTERS[selB.value];
    const bl = (f) => (typeof f.blurb === "function" ? f.blurb() : f.blurb);
    $("ar-blurb").innerHTML = '<span class="ca">' + fa.label + "</span>: " + bl(fa) + "<br>" + '<span class="cb">' + fb.label + "</span>: " + bl(fb);
    const ladderBot = (k) => k !== "you" && k !== "liar";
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
        document.getElementById("arena").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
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
    $("wallet-label").textContent = wallet.address ? short(wallet.address) + " · " + NET.label : "Connect Adena";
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
      renderWallet();
      if (adena.On) {
        try {
          adena.On("changedAccount", (a) => { wallet.address = typeof a === "string" ? a : ""; renderWallet(); });
          adena.On("changedNetwork", (c) => { if (c !== NET.chainId) { wallet.address = ""; renderWallet(); } });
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

  $("wallet-btn").addEventListener("click", async () => {
    if (wallet.address) { toast("Connected as <code>" + wallet.address + "</code> on " + NET.chainName + ".", "ok"); return; }
    if (await connect()) toast("Connected to Adena on " + NET.chainName + ". You can create a bot and sign rated matches from this page.", "ok");
  });
  $("bd-sign").addEventListener("click", async () => {
    const a = callArgs();
    const p = nameProblem(a.name);
    if (p) { $("bd-name-hint").textContent = p; $("bd-name-hint").classList.add("bad"); nameInput.focus(); return; }
    const res = await call("CreateBot", [a.name, a.style, a.risk, a.turn], 50000000, 1000000);
    if (res) {
      const url = NET.url + ":bot/" + a.name;
      toast("🎉 <b>" + esc(a.name) + "</b> is on the ladder at Elo 1200. <a href=\"" + url + "\" target=\"_blank\" rel=\"noopener\">See its page ↗</a>", "ok", 0);
    }
  });
  $("ar-rated").addEventListener("click", async () => {
    const a = selA.value, b = selB.value;
    const res = await call("Play", [a, b], 800000000, 2000000);
    if (res) toast("Rated match signed: <b>" + a + "</b> vs <b>" + b + "</b>. <a href=\"" + NET.url + "\" target=\"_blank\" rel=\"noopener\">See the result on the ladder ↗</a>", "ok", 0);
  });

  // ---------- referee demo ----------
  $("watch-liar").addEventListener("click", () => {
    selA.value = "hunter"; selB.value = "liar";
    updateBlurb();
    runMatch(randSeed());
    $("arena").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  });

  // ---------- trailer ----------
  const video = $("trailer-video"), cover = $("trailer-cover");
  cover.addEventListener("click", () => { cover.hidden = true; video.play(); });
  video.addEventListener("play", () => (cover.hidden = true));

  // ---------- go ----------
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
