// A faithful JavaScript port of the Trails rules engine and the house bots
// from p/ns/trails and r/ns/bots. Same seed and same bots give the same
// match, move for move, as the on-chain referee.
(function (root) {
  "use strict";

  const W = 11, H = 11, MAX_TURNS = 60, N = W * H;
  const UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3, NOMOVE = 4;
  const DIRS = [UP, RIGHT, DOWN, LEFT];
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const EMPTY = 0, MINE = 1, THEIRS = 2, WALL = 3;
  const RUNNING = 0, WIN_A = 1, WIN_B = 2, DRAW = 3;
  const MASK = (1n << 64n) - 1n;

  function step(x, y, d) { return [x + DX[d], y + DY[d]]; }

  class Game {
    constructor(seed) {
      this.cells = new Array(N).fill(0);
      this.pos = [[0, 0], [0, 0]];
      this.turn = 0;
      this.result = RUNNING;
      this.seed = BigInt.asUintN(64, BigInt(seed));
      this.heading = [RIGHT, LEFT];
      let r = this.seed;
      const next = () => {
        r = (r ^ (r << 13n)) & MASK;
        r = r ^ (r >> 7n);
        r = (r ^ (r << 17n)) & MASK;
        return r;
      };
      if (r === 0n) r = 0x9e3779b97f4a7c15n;
      const y = 2 + Number(next() % BigInt(H - 4));
      this.pos[0] = [1, y];
      this.pos[1] = [W - 2, H - 1 - y];
      this.set(1, y, 1);
      this.set(W - 2, H - 1 - y, 2);
      const walls = Number(next() % 4n);
      for (let i = 0; i < walls; i++) {
        const wx = 3 + Number(next() % BigInt(W - 6));
        const wy = Number(next() % BigInt(H));
        if (this.at(wx, wy) === 0 && this.at(W - 1 - wx, H - 1 - wy) === 0 &&
            !(wx === W - 1 - wx && wy === H - 1 - wy)) {
          this.set(wx, wy, 3);
          this.set(W - 1 - wx, H - 1 - wy, 3);
        }
      }
    }
    at(x, y) {
      if (x < 0 || y < 0 || x >= W || y >= H) return WALL;
      return this.cells[y * W + x];
    }
    set(x, y, v) { this.cells[y * W + x] = v; }
    over() { return this.result !== RUNNING; }
    apply(a, b) {
      const nx = [0, 0], ny = [0, 0], crash = [false, false], moves = [a, b];
      for (let s = 0; s < 2; s++) {
        if (!(moves[s] >= UP && moves[s] <= LEFT)) { crash[s] = true; continue; }
        nx[s] = this.pos[s][0] + DX[moves[s]];
        ny[s] = this.pos[s][1] + DY[moves[s]];
        if (this.at(nx[s], ny[s]) !== EMPTY) crash[s] = true;
      }
      if (!crash[0] && !crash[1] && nx[0] === nx[1] && ny[0] === ny[1]) crash[0] = crash[1] = true;
      for (let s = 0; s < 2; s++) {
        if (!crash[s]) {
          this.set(nx[s], ny[s], s + 1);
          this.pos[s] = [nx[s], ny[s]];
          this.heading[s] = moves[s];
        }
      }
      this.turn++;
      if (crash[0] && crash[1]) this.result = DRAW;
      else if (crash[0]) this.result = WIN_B;
      else if (crash[1]) this.result = WIN_A;
      else if (this.turn >= MAX_TURNS) this.result = DRAW;
      return crash;
    }
    view(side) { return new View(this, side); }
  }

  class View {
    constructor(g, side) { this.g = g; this.side = side; }
    at(x, y) {
      const c = this.g.at(x, y);
      if (c === 1 || c === 2) return c - 1 === this.side ? MINE : THEIRS;
      return c;
    }
    free(x, y) { return this.g.at(x, y) === EMPTY; }
    me() { return this.g.pos[this.side].slice(); }
    them() { return this.g.pos[1 - this.side].slice(); }
    heading() { return this.g.heading[this.side]; }
    turn() { return this.g.turn; }
    grid() {
      const gr = new Array(N).fill(0), me = this.side + 1;
      for (let i = 0; i < N; i++) {
        const c = this.g.cells[i];
        if (c === 0) continue;
        gr[i] = c === 3 ? WALL : c === me ? MINE : THEIRS;
      }
      return gr;
    }
  }

  function gridFree(gr, x, y) { return x >= 0 && y >= 0 && x < W && y < H && gr[y * W + x] === EMPTY; }

  function safeMoves(v) {
    const [x, y] = v.me();
    return DIRS.filter((d) => v.free(...step(x, y, d)));
  }

  function reachable(gr, x, y, limit) {
    const seen = new Array(N).fill(false), queue = new Array(N);
    let head = 0, tail = 0, count = 0;
    const start = y * W + x;
    seen[start] = true; queue[tail++] = start;
    const visit = (n) => { if (!seen[n] && gr[n] === EMPTY) { seen[n] = true; queue[tail++] = n; count++; } };
    while (head < tail) {
      const k = queue[head++], cx = k % W;
      if (k >= W) visit(k - W);
      if (cx < W - 1) visit(k + 1);
      if (k < W * (H - 1)) visit(k + W);
      if (cx > 0) visit(k - 1);
      if (limit > 0 && count >= limit) return limit;
    }
    return count;
  }

  // ---- the no-code strategy (p/ns/trails/tuned.gno) ----
  const STYLES = ["balanced", "aggressive", "cautious", "hugger"];
  const TURN_NONE = 0, TURN_LEFT = 1, TURN_RIGHT = 2;
  const leftOf = (d) => (d + 3) % 4, rightOf = (d) => (d + 1) % 4;

  function tuned(settings) {
    return {
      move(v) {
        let s = settings;
        const gr = v.grid();
        const [x, y] = v.me(), [ox, oy] = v.them();
        let h = v.heading();
        if (h < UP || h > LEFT) h = UP;
        let first = leftOf(h), second = rightOf(h);
        if (s.turn === TURN_RIGHT) [first, second] = [second, first];
        const order = [h, first, second];
        const bonus = s.turn !== TURN_NONE ? [1, 2, 0] : [1, 0, 0];
        const need = 12 - s.risk;
        let best = h, bestScore = -(2 ** 30);
        order.forEach((d, i) => {
          const [nx, ny] = step(x, y, d);
          if (!gridFree(gr, nx, ny)) return;
          const k = ny * W + nx;
          gr[k] = MINE;
          const space = reachable(gr, nx, ny, 30);
          let blocked = 0;
          for (const d2 of DIRS) if (!gridFree(gr, ...step(nx, ny, d2))) blocked++;
          gr[k] = EMPTY;
          const dist = Math.abs(nx - ox) + Math.abs(ny - oy);
          let score = space * 4 + bonus[i];
          if (space < need) score -= 1000;
          switch (s.style) {
            case 1: score += (W + H - dist) * (2 + Math.trunc(s.risk / 2)); break;
            case 2: score += dist * 3; break;
            case 3: if (blocked < 4) score += blocked * 6; break;
            default: score += space;
          }
          if (dist === 1 && s.risk < 7) score -= 60;
          if (score > bestScore) { best = d; bestScore = score; }
        });
        return best;
      },
    };
  }

  // ---- coded house bots (r/ns/bots/*) ----
  function rookie() {
    let heading = RIGHT;
    return {
      move(v) {
        const [x, y] = v.me();
        if (v.turn() === 0) heading = x > Math.trunc(W / 2) ? LEFT : RIGHT;
        if (v.free(...step(x, y, heading))) return heading;
        const safe = safeMoves(v);
        if (safe.length === 0) return heading;
        heading = safe[0];
        return heading;
      },
    };
  }

  function hugger() {
    return {
      move(v) {
        const [x, y] = v.me();
        let best = UP, score = -1;
        for (const d of safeMoves(v)) {
          const [nx, ny] = step(x, y, d);
          let s = 0;
          for (const d2 of DIRS) if (!v.free(...step(nx, ny, d2))) s++;
          if (s === 4) s = -1;
          if (s > score) { best = d; score = s; }
        }
        return best;
      },
    };
  }

  function territory(gr, mx, my, ox, oy) {
    const owner = new Array(N).fill(0), depth = new Array(N).fill(0), queue = new Array(N);
    let head = 0, tail = 2, count = 0;
    const a = my * W + mx, b = oy * W + ox;
    owner[a] = 1; owner[b] = 2; queue[0] = a; queue[1] = b;
    while (head < tail) {
      const k = queue[head++], o = owner[k];
      if (o === 3) continue;
      const cx = k % W;
      for (let i = 0; i < 4; i++) {
        let nk = -1;
        if (i === 0 && k >= W) nk = k - W;
        if (i === 1 && cx < W - 1) nk = k + 1;
        if (i === 2 && k < N - W) nk = k + W;
        if (i === 3 && cx > 0) nk = k - 1;
        if (nk < 0 || gr[nk] !== EMPTY) continue;
        if (owner[nk] === 0) {
          owner[nk] = o; depth[nk] = depth[k] + 1; queue[tail++] = nk;
          if (o === 1) count++;
        } else if (owner[nk] !== o && owner[nk] !== 3 && depth[nk] === depth[k] + 1) {
          if (owner[nk] === 1) count--;
          owner[nk] = 3;
        }
      }
    }
    return count;
  }

  function flood() {
    return {
      move(v) {
        const gr = v.grid();
        const [x, y] = v.me(), [ox, oy] = v.them();
        let best = UP, score = -(2 ** 30);
        for (const d of DIRS) {
          const [nx, ny] = step(x, y, d);
          if (!gridFree(gr, nx, ny)) continue;
          gr[ny * W + nx] = MINE;
          let s = territory(gr, nx, ny, ox, oy) * 4 + reachable(gr, nx, ny, 0);
          gr[ny * W + nx] = EMPTY;
          if (Math.abs(nx - ox) + Math.abs(ny - oy) === 1) s -= 50;
          if (s > score) { best = d; score = s; }
        }
        return best;
      },
    };
  }

  // the referee's test bots
  const liar = () => ({ move: (v) => (v.turn() >= 2 ? 42 : v.heading()) });

  const HOUSE = {
    flood: { make: flood, kind: "code", blurb: "Flood-fills the board and claims the most territory. The strongest house bot." },
    hunter: { make: () => tuned({ style: 1, risk: 6, turn: TURN_LEFT }), kind: "no-code", blurb: "Aggressive, risk 6, turns left. Chases you to cut you off." },
    turtle: { make: () => tuned({ style: 2, risk: 2, turn: TURN_RIGHT }), kind: "no-code", blurb: "Cautious, risk 2, turns right. Keeps its distance and guards space." },
    hugger: { make: hugger, kind: "code", blurb: "Hugs walls to pack its trail tightly. Hard to trap, easy to out-claim." },
    rookie: { make: rookie, kind: "code", blurb: "Drives straight and turns only when blocked. Everyone's first win." },
  };

  // Play a whole match. Returns the moves, the replay string and the result.
  function play(seed, botA, botB) {
    const g = new Game(seed);
    const start = g.cells.slice(), starts = [g.pos[0].slice(), g.pos[1].slice()];
    const turns = [];
    let replay = "";
    while (!g.over()) {
      let a, b;
      try { a = botA.move(g.view(0)); } catch (e) { a = NOMOVE; }
      try { b = botB.move(g.view(1)); } catch (e) { b = NOMOVE; }
      const enc = (d) => (d >= UP && d <= LEFT ? d : NOMOVE);
      replay += String.fromCharCode(65 + enc(a) * 5 + enc(b));
      const crash = g.apply(a, b);
      turns.push({ moves: [a, b], pos: [g.pos[0].slice(), g.pos[1].slice()], crash });
    }
    return { seed: g.seed, start, starts, turns, replay, result: g.result, length: g.turn };
  }

  // Rebuild a stored match from its seed and replay string, the way the
  // arena does (trails.Replay): one letter per turn, both moves in it.
  function replay(seed, moves) {
    const g = new Game(seed);
    const start = g.cells.slice(), starts = [g.pos[0].slice(), g.pos[1].slice()];
    const turns = [];
    for (let i = 0; i < moves.length && !g.over(); i++) {
      const v = moves.charCodeAt(i) - 65;
      const a = v >= 0 && v <= 24 ? Math.floor(v / 5) : NOMOVE;
      const b = v >= 0 && v <= 24 ? v % 5 : NOMOVE;
      const crash = g.apply(a, b);
      turns.push({ moves: [a, b], pos: [g.pos[0].slice(), g.pos[1].slice()], crash });
    }
    return { seed: g.seed, start, starts, turns, replay: moves, result: g.result, length: g.turn };
  }

  function parseSeed36(s) {
    let n = 0n;
    for (const c of s) n = n * 36n + BigInt(parseInt(c, 36));
    return BigInt.asUintN(64, n);
  }

  root.Trails = {
    W, H, MAX_TURNS, UP, RIGHT, DOWN, LEFT, NOMOVE, DX, DY,
    RUNNING, WIN_A, WIN_B, DRAW, STYLES, TURN_NONE, TURN_LEFT, TURN_RIGHT,
    Game, tuned, rookie, hugger, flood, liar, HOUSE, play, replay, parseSeed36,
  };
})(typeof window !== "undefined" ? window : globalThis);
