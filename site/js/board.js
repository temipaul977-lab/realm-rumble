// Draws a Trails match on a canvas in the arena's light-cycle style:
// glowing trails, rounded walls, bright heads and a crash star.
(function () {
  "use strict";
  const T = window.Trails;
  const COLORS = ["#38bdf8", "#fb923c"];

  class Board {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.match = null;
      this.t = 0; // turns shown, may be fractional while animating
      this.resize();
      window.addEventListener("resize", () => { this.resize(); this.draw(); });
    }
    resize() {
      const css = this.canvas.clientWidth || 460;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(css * dpr);
      this.canvas.height = Math.round(css * dpr);
      this.scale = this.canvas.width / 460;
    }
    load(match) { this.match = match; this.t = 0; this.draw(); }

    // path of one side's head up to time t, as cell coordinates
    path(side, t) {
      const m = this.match;
      const pts = [m.starts[side]];
      const whole = Math.floor(t);
      for (let i = 0; i < whole && i < m.turns.length; i++) {
        const p = m.turns[i].pos[side], last = pts[pts.length - 1];
        if (p[0] !== last[0] || p[1] !== last[1]) pts.push(p);
      }
      const frac = t - whole;
      if (frac > 0 && whole < m.turns.length) {
        const p = m.turns[whole].pos[side], last = pts[pts.length - 1];
        if (p[0] !== last[0] || p[1] !== last[1]) {
          pts.push([last[0] + (p[0] - last[0]) * frac, last[1] + (p[1] - last[1]) * frac]);
        }
      }
      return pts;
    }

    draw() {
      const ctx = this.ctx, s = this.scale;
      const W = this.canvas.width, H = this.canvas.height;
      const pad = 14 * s, cell = (460 * s - 2 * pad) / T.W;
      const cx = (v) => pad + (v + 0.5) * cell;
      ctx.clearRect(0, 0, W, H);

      // background
      const bg = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, W * 0.75);
      bg.addColorStop(0, "#141c3a");
      bg.addColorStop(1, "#070b18");
      ctx.fillStyle = bg;
      roundRect(ctx, 0, 0, W, H, 16 * s);
      ctx.fill();

      // grid
      ctx.strokeStyle = "#1e2a4a";
      ctx.lineWidth = 1 * s;
      ctx.beginPath();
      for (let i = 0; i <= T.W; i++) {
        ctx.moveTo(pad + i * cell, pad); ctx.lineTo(pad + i * cell, pad + T.H * cell);
        ctx.moveTo(pad, pad + i * cell); ctx.lineTo(pad + T.W * cell, pad + i * cell);
      }
      ctx.stroke();
      ctx.strokeStyle = "#2b3a66";
      ctx.lineWidth = 2 * s;
      roundRect(ctx, pad, pad, T.W * cell, T.H * cell, 4 * s);
      ctx.stroke();

      const m = this.match;
      if (!m) return;

      // walls
      for (let i = 0; i < m.start.length; i++) {
        if (m.start[i] !== 3) continue;
        const x = i % T.W, y = Math.floor(i / T.W);
        ctx.fillStyle = "#334155";
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 2 * s;
        roundRect(ctx, pad + x * cell + 3 * s, pad + y * cell + 3 * s, cell - 6 * s, cell - 6 * s, 6 * s);
        ctx.fill(); ctx.stroke();
      }

      const t = Math.max(0, Math.min(this.t, m.turns.length));
      for (let side = 0; side < 2; side++) {
        const pts = this.path(side, t);
        if (pts.length > 1) {
          ctx.save();
          ctx.lineCap = "round"; ctx.lineJoin = "round";
          ctx.strokeStyle = COLORS[side];
          ctx.shadowColor = COLORS[side];
          ctx.shadowBlur = 18 * s;
          ctx.globalAlpha = 0.95;
          ctx.lineWidth = cell * 0.36;
          ctx.beginPath();
          pts.forEach((p, i) => (i ? ctx.lineTo(cx(p[0]), cx(p[1])) : ctx.moveTo(cx(p[0]), cx(p[1]))));
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = cell * 0.08;
          ctx.stroke();
          ctx.restore();
        }
        const h = pts[pts.length - 1];
        ctx.save();
        ctx.shadowColor = COLORS[side];
        ctx.shadowBlur = 20 * s;
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = COLORS[side];
        ctx.lineWidth = cell * 0.13;
        ctx.beginPath();
        ctx.arc(cx(h[0]), cx(h[1]), cell * 0.27, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // crash stars on the final turn
      if (t >= m.turns.length && m.turns.length) {
        const last = m.turns[m.turns.length - 1];
        for (let side = 0; side < 2; side++) {
          if (!last.crash[side]) continue;
          const p = last.pos[side], d = last.moves[side];
          let x = cx(p[0]), y = cx(p[1]);
          if (d >= 0 && d <= 3) { x += T.DX[d] * cell / 2; y += T.DY[d] * cell / 2; }
          star(ctx, x, y, cell * 0.5, s);
        }
      }
    }
  }

  function star(ctx, x, y, r, s) {
    const pts = [[0,-20],[5,-7],[19,-11],[9,0],[19,11],[5,7],[0,20],[-5,7],[-19,11],[-9,0],[-19,-11],[-5,-7]];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 20, r / 20);
    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = 24 * s;
    ctx.fillStyle = "#fde047";
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  window.TrailsBoard = Board;
})();
