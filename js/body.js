/* The 3D body. Anatomy from BodyParts3D (Database Center for Life Science, CC BY 4.0),
   simplified for the web. Drawn like an X-ray: surfaces glow where they turn away from you.
   It only redraws while something is moving. */
// [part, vertex offset, vertex count, index offset, index count]
const PARTS = [[0, 0, 31421, 377052, 185622], [1, 748296, 10452, 873720, 62415], [2, 998552, 13850, 1164752, 78528], [3, 1321808, 13576, 1484720, 80892], [4, 1646504, 3906, 1693376, 23058], [5, 1739492, 452, 1744916, 2700], [6, 1750316, 2290, 1777796, 13428], [7, 1804652, 303, 1808288, 1584], [8, 1811456, 51, 1812068, 195]];
// parts: 0 bones, 1 skin, 2 arteries, 3 brain, 4 heart, 5 stomach, 6 left foot, 7 scalp, 8 breast
const LOOK = { 0: [.55, .7, 1, .34], 1: [.45, .62, 1, .17], 2: [.95, .45, .5, .1], 3: [.6, .7, 1, .035], 4: [1, .5, .55, .22], 5: [.6, .75, 1, .16], 6: [.55, .7, 1, .3], 7: [.45, .62, 1, .17], 8: [.45, .62, 1, .17] };
const GLOW = { 2: .5, 3: .15, 4: .9, 5: .8, 6: .85, 7: 1.1, 8: 1.3 };
const LIT = [1, .45, .3];
// project id: [part to light, pin position on the body]
const PINS = {
  "brain-tumour": [3, [-.03, .93, .03]], "breast-cancer": [8, [-.075, .52, .14]], "glucose": [2, [-.267, .224, 0]],
  "experience": [7, [.03, .985, -.02]], "background": [4, [.03, .51, .06]], "poshan": [5, [.05, .365, .08]], "diabinsight": [6, [.12, -.955, .06]]
};
const VS = `attribute vec3 p,n;uniform vec2 r;varying float f;
void main(){vec3 q=p*1.024;vec3 a=vec3(q.x*r.x+q.z*r.y,q.y,q.z*r.x-q.x*r.y);float z=n.z*r.x-n.x*r.y;
f=1.-abs(z);gl_Position=vec4(a.x*355./210.,a.y*355./375.,-a.z*.5,1.-a.z*.12);}`;
const FS = `precision mediump float;varying float f;uniform vec4 c;void main(){float g=.1+pow(clamp(f,0.,1.),1.7);gl_FragColor=vec4(c.rgb*c.a*g,0.);}`;

// Loads the model into a canvas. draw(angle, lit, shown) takes 0 to 1 per part id
export async function rig(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return;
  const res = await fetch(new URL("../assets/body/body.bin", import.meta.url));
  if (!res.ok) return;
  const data = await res.arrayBuffer();

  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const at = { p: gl.getAttribLocation(prog, "p"), n: gl.getAttribLocation(prog, "n") }, un = { r: gl.getUniformLocation(prog, "r"), c: gl.getUniformLocation(prog, "c") };
  const parts = PARTS.map(([id, vo, vn, io, ic]) => {
    const v = gl.createBuffer(), i = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, vo, vn * 12), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(data, io, ic * 2), gl.STATIC_DRAW);
    return { id, v, i, ic, on: 0 };
  });
  gl.enableVertexAttribArray(at.p); gl.enableVertexAttribArray(at.n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  return {
    parts,
    draw(angle, lit, shown) {
      const c = Math.cos(angle), s = Math.sin(angle);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(un.r, c, s);
      const dim = Math.max(...parts.map(p => lit[p.id]));
      for (const p of parts) {
        const [r, g, b, a] = LOOK[p.id], k = lit[p.id], fade = (1 - .45 * dim * (1 - k)) * (shown ? shown[p.id] : 1);
        if (fade < .01) continue;
        const A = (a + ((GLOW[p.id] || a) - a) * k) * fade;
        gl.uniform4f(un.c, r + (LIT[0] - r) * k, g + (LIT[1] - g) * k, b + (LIT[2] - b) * k, A);
        gl.bindBuffer(gl.ARRAY_BUFFER, p.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.i);
        gl.vertexAttribPointer(at.p, 3, gl.SHORT, true, 12, 0); gl.vertexAttribPointer(at.n, 3, gl.BYTE, true, 12, 8);
        gl.drawElements(gl.TRIANGLES, p.ic, gl.UNSIGNED_SHORT, 0);
      }
    }
  };
}

export async function start(plate) {
  const canvas = plate.querySelector("canvas"), slider = document.getElementById("turn");
  const body = await rig(canvas);
  if (!body) return;
  const parts = body.parts;

  const pins = [...plate.querySelectorAll(".pin")].map(g => ({ g, at: PINS[g.dataset.pin][1], line: g.querySelector("path"), dot: g.querySelector("g"), end: g.dataset.end.split(" ").map(Number) }));
  let angle = 0, goal = 0, lit = null, frame = 0, last = 0, seen = false;
  // Heart glow through one beat, 0 to 1: a quick rise, then a slower fall
  const HEART = 4, beating = () => seen && plate.dataset.bpm > 0;
  const beat = () => { if (!beating()) return 0; const t = performance.now() / 60000 * plate.dataset.bpm % 1; return t < .12 ? t / .12 : Math.exp(-(t - .12) * 6); };

  const draw = () => {
    const c = Math.cos(angle), s = Math.sin(angle), lift = beat();
    body.draw(angle, Object.fromEntries(parts.map(p => [p.id, p.id === HEART ? Math.max(p.on, lift) : p.on])));
    for (const { at: [x, y, z], line, dot, end: [ex, ey] } of pins) {
      const w = 1 - (z * c - x * s) * .12, px = (x * c + z * s) * 355 / w, py = 375 - y * 355 / w;
      dot.setAttribute("transform", `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
      line.setAttribute("d", `M${px.toFixed(1)} ${py.toFixed(1)}L${ex * .7} ${ey}H${ex}`);
    }
  };
  const step = now => {
    const dt = Math.min(50, now - last); last = now;
    const ease = 1 - Math.exp(-dt / 160);
    angle += (goal - angle) * (dragging ? 1 : 1 - Math.exp(-dt / 420));
    const turning = Math.abs(goal - angle) > .002;
    let busy = turning || beating();
    if (!turning) angle = goal;
    for (const p of parts) {
      const t = p.id === lit ? 1 : 0; p.on += (t - p.on) * ease;
      if (Math.abs(t - p.on) > .01) busy = true; else p.on = t;
    }
    draw();
    frame = busy ? requestAnimationFrame(step) : 0;
  };
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };

  const size = () => {
    const b = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(b.width * d); canvas.height = Math.round(b.height * d); wake();
  };
  let dragging = null;
  const TAU = Math.PI * 2, show = () => { slider.value = Math.round((((goal + Math.PI) % TAU + TAU) % TAU - Math.PI) * 180 / Math.PI); };
  canvas.addEventListener("pointerdown", e => { dragging = [e.clientX, goal]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (dragging) { goal = dragging[1] + (e.clientX - dragging[0]) / 110; show(); wake(); } });
  for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, () => { dragging = null; });
  slider.addEventListener("input", () => { const t = slider.value * Math.PI / 180; angle -= Math.round((angle - t) / TAU) * TAU; goal = t; wake(); });
  canvas.addEventListener("webglcontextlost", () => plate.classList.remove("live"));
  plate.addEventListener("light", e => { lit = PINS[e.detail]?.[0] ?? null; wake(); });

  const note = document.getElementById("heartNote");
  const pace = () => {
    if (!plate.dataset.bpm) return;
    note.textContent = `The heart is beating at your ${plate.dataset.bpm} beats per minute.`;
    note.hidden = false; wake();
  };
  plate.addEventListener("bpm", pace); pace();
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(canvas);
  new ResizeObserver(size).observe(canvas);
  size();
  // One turn on arrival, then it holds still
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) angle = -Math.PI * 1.1;
  plate.classList.add("live"); document.getElementById("turnRow").hidden = false; wake();
}
