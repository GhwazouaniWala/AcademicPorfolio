import { t as tr } from '../i18n.js';
// Isometric SVG teardown: the fallback when WebGL is missing, lost, or motion is off.
const NS = 'http://www.w3.org/2000/svg';
const G = 100, TH = 5, A = 72, C = .866, S = .5, W2 = 55, D2 = 35;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const f = p => p[0].toFixed(1) + ',' + p[1].toFixed(1);

export function createSvg(stage, { onSelect }) {
  const svg = document.createElementNS(NS, 'svg');
  svg.id = 'tdsvg';
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', tr("Exploded drawing of the system's stages"));
  stage.append(svg);

  let st = null, sysId = null, AZ = 0, orb = null, moved = false;
  const P = (x, y, z) => { const c = Math.cos(AZ), s = Math.sin(AZ), u = x * c - y * s, v = x * s + y * c; return [(u - v) * C, (u + v) * S - z]; };
  const dep = p => p.x * (Math.cos(AZ) + Math.sin(AZ)) + p.y * (Math.cos(AZ) - Math.sin(AZ));
  const pose = (n, i) => { const e = ease(st.t); return { x: n.l * A * e, y: -n.l * A * e, z: i * 6 * (1 - e) + n.r * G * e + (n.id === st.sel ? 10 * e : 0) }; };

  function draw() {
    const sys = st.sys, m = {};
    sys.st.forEach((n, i) => m[n.id] = pose(n, i));
    let s = '';
    [...sys.st].sort((a, b) => m[a.id].z - m[b.id].z || dep(m[a.id]) - dep(m[b.id])).forEach(n => {
      const { x, y, z } = m[n.id], t = P(x - W2, y - D2, z), r = P(x + W2, y - D2, z), b = P(x + W2, y + D2, z), l = P(x - W2, y + D2, z), d = q => [q[0], q[1] + TH];
      s += `<g class="pl${n.id === st.sel ? ' on' : ''}${st.hot.includes(n.id) ? ' hot' : ''}" data-id="${n.id}"><polygon class="s1" points="${f(l)} ${f(b)} ${f(d(b))} ${f(d(l))}"/><polygon class="s2" points="${f(b)} ${f(r)} ${f(d(r))} ${f(d(b))}"/><polygon class="tp" points="${f(t)} ${f(r)} ${f(b)} ${f(l)}"/></g>`;
      if (st.t > .3) sys.ed.filter(e => e[0] === n.id).forEach(([a, c]) => { const p = P(m[a].x, m[a].y, m[a].z), q = P(m[c].x, m[c].y, m[c].z - TH); s += `<line class="con" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`; });
    });
    st.packets.forEach(([a, c, k]) => { const p = P(m[a].x, m[a].y, m[a].z), q = P(m[c].x, m[c].y, m[c].z - TH); s += `<circle class="pkt" r="7" cx="${p[0] + (q[0] - p[0]) * k}" cy="${p[1] + (q[1] - p[1]) * k}"/>`; });
    if (st.t > .6) sys.st.forEach((n, i) => {
      const { x, y, z } = m[n.id], b = P(x + W2, y + D2, z), c = P(x, y, z);
      s += `<g class="bal${n.id === st.sel ? ' on' : ''}" data-id="${n.id}"><circle cx="${b[0]}" cy="${b[1] + TH + 14}" r="11"/><text x="${b[0]}" y="${b[1] + TH + 14}">${i + 1}</text></g>`;
      if (n.kind !== 'slab') s += `<text class="kind" x="${c[0]}" y="${c[1]}">${n.kind}</text>`; // which object the 3D view draws here
    });
    svg.innerHTML = s;
  }
  function fit() {
    const sys = st.sys, R = Math.max(...sys.st.map(n => n.r)), Lm = Math.max(...sys.st.map(n => Math.abs(n.l))), xe = Lm * 2 * A * C + (W2 + D2) * C + 20;
    const top = -R * G - (W2 + D2) * S - 22, bot = (W2 + D2) * S + TH + 34;
    svg.setAttribute('viewBox', `${-xe} ${top} ${2 * xe} ${bot - top}`);
  }

  const down = e => { orb = { x: e.clientX, a: AZ }; moved = false; };
  const move = e => { if (!orb || !st) return; const dx = e.clientX - orb.x; if (Math.abs(dx) > 4) moved = true; AZ = Math.max(-.7, Math.min(.7, orb.a + dx * .005)); draw(); };
  const up = () => { orb = null; };
  svg.addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  svg.addEventListener('click', e => { if (moved) return; const g = e.target.closest('[data-id]'); if (g) onSelect(g.getAttribute('data-id')); });

  return {
    update(s) {
      st = s;
      if (!s.sys) return;
      if (s.sys.id !== sysId) { sysId = s.sys.id; AZ = 0; fit(); }
      draw();
    },
    dispose() {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      svg.remove();
    },
  };
}
