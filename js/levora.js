/* A browser preview of Levora: glass windows that keep their place in a room while you look around.
   The room is wider than the view. Looking around slides the room and the windows together. */
import { rig } from "./body.js";

const LAYERS = { skin: [1, 7, 8], bones: [0, 6], arteries: [2], brain: [3], heart: [4], stomach: [5] };
const QUIZ = [
  ["heart", "It beats about 100,000 times a day."],
  ["brain", "It uses around 20% of your energy at rest."],
  ["stomach", "Its acid starts breaking down protein."],
  ["arteries", "They carry blood away from the heart."]
];
const FOCUS = { heart: [2.3, .5], brain: [3, .9], stomach: [2.3, .36], arteries: [1, 0] }; // zoom, height on the body

const RAD = Math.PI / 180, turnBy = d => ((d + 540) % 360 + 360) % 360 - 180;

/* Which way you face, in degrees clockwise. The raw compass angle jumps when a phone is held upright,
   so this adds the directions the back camera and the top of the screen point in: one of them is always level. */
export function heading(alpha, beta, gamma, screenAngle = 0) {
  const [a, b, g, t] = [alpha, beta, gamma, screenAngle].map(v => v * RAD), { sin, cos } = Math;
  const east = -(cos(a) * sin(g) + sin(a) * sin(b) * cos(g)) + sin(t) * (cos(a) * cos(g) - sin(a) * sin(b) * sin(g)) - cos(t) * sin(a) * cos(b);
  const north = -(sin(a) * sin(g) - cos(a) * sin(b) * cos(g)) + sin(t) * (sin(a) * cos(g) + cos(a) * sin(b) * sin(g)) + cos(t) * cos(a) * cos(b);
  return Math.atan2(east, north) / RAD;
}

/* Takes headings and returns how far to turn. Smooths hard when the phone is still and lightly when it moves,
   then ignores wobble smaller than this phone's own sensor noise, so a still phone gives a still room. */
export function steady() {
  let raw = null, was = 0, smooth = 0, speed = 0, held = 0, noise = .3, then = 0;
  return (deg, now) => {
    if (raw === null) { raw = smooth = held = deg; then = now; return 0; }
    const dt = Math.min(.1, Math.max(.004, (now - then) / 1000)), step = turnBy(deg - raw), mix = hz => 1 - Math.exp(-2 * Math.PI * hz * dt);
    then = now; raw += step;
    noise += (Math.min(6, Math.abs(step - was) / 2) - noise) * mix(.3); was = step;
    speed += (step / dt - speed) * mix(1);
    smooth += (raw - smooth) * mix(.7 + .08 * Math.max(0, Math.abs(speed) - 4));
    const slack = Math.min(3, .25 + noise), off = smooth - held;
    if (Math.abs(off) <= slack) return 0;
    const by = off - Math.sign(off) * slack; held += by; return by;
  };
}

export async function start(stage) {
  const $ = s => stage.querySelector(s), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const room = $(".room"), hint = $("#lvHint"), wins = [...stage.querySelectorAll(".glass")], dock = [...stage.querySelectorAll("[data-win]")];
  const WIDTH = 1900, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---- Looking around ---- */
  let quit = () => {};
  let pan = null, moving = false;
  let view = 0, aim = 0, frame = 0, top = 10;
  const range = () => Math.max(0, WIDTH - stage.clientWidth);
  let tick = 0;
  const slide = now => {
    const dt = Math.min(50, now - tick); tick = now;
    view += (aim - view) * (still || pan ? 1 : 1 - Math.exp(-dt / (moving ? 45 : 110)));
    if (Math.abs(aim - view) < .3) view = aim;
    room.style.transform = `translate3d(${-view}px,0,0)`;
    frame = view === aim ? 0 : requestAnimationFrame(slide);
  };
  const go = () => { if (!frame) { tick = performance.now(); frame = requestAnimationFrame(slide); } };
  const look = x => { aim = clamp(x, 0, range()); go(); };
  const lookAt = w => look(w.offsetLeft + w.offsetWidth / 2 - stage.clientWidth / 2);

  /* ---- Windows ---- */
  const front = w => { w.style.zIndex = ++top; };
  const put = (w, x, y) => {
    w.style.left = clamp(x, 8, WIDTH - w.offsetWidth - 8) + "px";
    w.style.top = clamp(y, 8, stage.clientHeight - 130) + "px";
  };
  const arrange = () => {
    const small = stage.clientWidth < 700, mid = WIDTH / 2, [body, layers, quiz] = wins;
    if (small && stage.classList.contains("asking")) { // question and body have to be visible together
      put(body, mid - body.offsetWidth / 2, 10); put(quiz, mid - quiz.offsetWidth / 2, 18 + body.offsetHeight); front(quiz); return;
    }
    put(body, mid - body.offsetWidth / 2, small ? 14 : 18);
    put(layers, small ? mid + 150 : mid + 185, 60);
    put(quiz, small ? mid - 150 - quiz.offsetWidth : mid - 185 - quiz.offsetWidth, 80);
  };
  const show = (w, on) => { w.hidden = !on; dock.find(b => b.dataset.win === w.id).setAttribute("aria-pressed", String(on)); };
  dock.forEach(b => b.addEventListener("click", () => {
    const w = document.getElementById(b.dataset.win);
    show(w, true); front(w); lookAt(w);
  }));
  wins.forEach(w => {
    const bar = w.querySelector(".grip");
    let from = null;
    w.addEventListener("pointerdown", () => front(w));
    bar.addEventListener("pointerdown", e => { from = [e.clientX - w.offsetLeft, e.clientY - w.offsetTop]; bar.setPointerCapture(e.pointerId); w.classList.add("held"); });
    bar.addEventListener("pointermove", e => { if (from) put(w, e.clientX - from[0], e.clientY - from[1]); });
    for (const t of ["pointerup", "pointercancel"]) bar.addEventListener(t, () => { from = null; w.classList.remove("held"); });
    bar.addEventListener("keydown", e => {
      const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
      if (d) { e.preventDefault(); put(w, w.offsetLeft + d[0], w.offsetTop + d[1]); lookAt(w); }
    });
    w.querySelector(".shut").addEventListener("click", () => { show(w, false); dock.find(b => b.dataset.win === w.id).focus(); if (w.id === "lvQuiz") quit(); });
    // Tabbing to a window that is out of view turns towards it, instead of the browser scrolling the stage
    w.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) lookAt(w); stage.scrollLeft = 0; });
  });
  stage.addEventListener("pointerdown", e => { if (!e.target.closest(".glass,.dock,.invite")) { pan = [e.clientX, aim]; stage.setPointerCapture(e.pointerId); stage.classList.add("held"); } });
  stage.addEventListener("pointermove", e => { if (pan) { look(pan[1] - (e.clientX - pan[0]) * 1.4); if (Math.abs(e.clientX - pan[0]) > 40) hint.hidden = true; } });
  for (const t of ["pointerup", "pointercancel"]) stage.addEventListener(t, () => { pan = null; stage.classList.remove("held"); });

  // Levora's cursor: a ring between the fingertips that closes when you pinch
  const ring = $(".ring");
  stage.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const b = stage.getBoundingClientRect();
    ring.style.transform = `translate(${e.clientX - b.left}px,${e.clientY - b.top}px)`; ring.classList.add("on");
  });
  stage.addEventListener("pointerleave", () => ring.classList.remove("on"));
  stage.addEventListener("pointerdown", () => ring.classList.add("pinch"));
  addEventListener("pointerup", () => ring.classList.remove("pinch"));

  $("#lvHome").addEventListener("click", () => { wins.forEach(w => show(w, true)); arrange(); look((WIDTH - stage.clientWidth) / 2); });

  /* ---- On a phone, turning it looks around ---- */
  const turn = $("#lvTurn"), invite = $("#lvInvite"), begin = $("#lvBegin");
  if (matchMedia("(pointer: coarse)").matches && window.DeviceOrientationEvent) {
    let filter = null, heard = false, turned = 0;
    const say = t => { hint.querySelector("span").textContent = t; hint.hidden = false; };
    const feel = e => {
      if (e.alpha === null) return;
      heard = true;
      const by = filter(heading(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0), e.timeStamp);
      if (!by || pan) return; // a finger on the room wins
      look(aim + by * 13);
      turned += Math.abs(by); if (turned > 25) hint.hidden = true;
    };
    const stop = () => { moving = false; turn.setAttribute("aria-pressed", "false"); removeEventListener("deviceorientation", feel); };
    const move = async () => {
      invite.hidden = true;
      try { if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== "granted") throw 0; }
      catch { say("Motion access is off. Drag to look around."); return; }
      filter = steady(); heard = false; turned = 0; moving = true; turn.setAttribute("aria-pressed", "true");
      addEventListener("deviceorientation", feel); say("Turn slowly left and right");
      setTimeout(() => { if (moving && !heard) { stop(); say("This phone can’t sense turning. Drag to look around."); } }, 1500);
    };
    turn.hidden = false; invite.hidden = false; hint.hidden = true;
    turn.addEventListener("click", () => { if (moving) { stop(); hint.hidden = true; } else move(); });
    begin.addEventListener("click", () => { move(); turn.focus({ preventScroll: true }); });
    $("#lvDrag").addEventListener("click", () => { invite.hidden = true; say("Drag to look around"); turn.focus({ preventScroll: true }); });
  }

  stage.hidden = false; arrange(); view = aim = range() / 2; slide(performance.now());
  let wide = stage.clientWidth;
  new ResizeObserver(() => { if (stage.clientWidth !== wide) { wide = stage.clientWidth; arrange(); look(range() / 2); } }).observe(stage);

  /* ---- The body ---- */
  const canvas = $("canvas"), box = canvas.parentElement, zoom = $("#lvZoom");
  const body = await rig(canvas);
  if (!body) { $("#lvLoad").textContent = "The 3D body can’t run in this browser."; return; }
  $("#lvLoad").remove();
  const shown = {}, want = {}, lit = {};
  for (const ids of Object.values(LAYERS)) for (const i of ids) { shown[i] = want[i] = 1; lit[i] = 0; }
  let angle = still ? .5 : -2, goal = .5, z = 1, zGoal = 1, at = .5, atGoal = .5, glow = null, run = 0, last = 0, drag = null, seen = false;
  const paint = now => {
    const dt = Math.min(50, now - last), k = still ? 1 : 1 - Math.exp(-dt / 170); last = now;
    angle += (goal - angle) * (drag ? 1 : k * .6); z += (zGoal - z) * k; at += (atGoal - at) * k;
    let busy = Math.abs(goal - angle) > .002 || Math.abs(zGoal - z) > .002 || Math.abs(atGoal - at) > .002;
    for (const i in shown) {
      const on = LAYERS[glow]?.includes(+i) ? 1 : 0, vis = on || want[i];
      shown[i] += (vis - shown[i]) * k; lit[i] += (on - lit[i]) * k;
      if (Math.abs(vis - shown[i]) > .01 || Math.abs(on - lit[i]) > .01) busy = true;
    }
    // The canvas grows with zoom and slides so that height `at` stays in the middle
    const h = box.clientHeight, w = h * .56;
    canvas.style.transform = `translate(${(box.clientWidth - w) / 2}px,0) translateY(${(at * .47) * h * (z - 1)}px) scale(${z})`;
    body.draw(angle, lit, shown);
    run = busy && seen ? requestAnimationFrame(paint) : 0;
  };
  const wake = () => { if (!run) { last = performance.now(); run = requestAnimationFrame(paint); } };
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2) * 1.5, h = box.clientHeight; canvas.style.height = h + "px"; canvas.style.width = h * .56 + "px"; canvas.height = h * d; canvas.width = h * .56 * d; wake(); };
  new ResizeObserver(size).observe(box);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(stage);
  box.addEventListener("pointerdown", e => { drag = [e.clientX, goal]; box.setPointerCapture(e.pointerId); });
  box.addEventListener("pointermove", e => { if (drag) { goal = drag[1] + (e.clientX - drag[0]) / 90; wake(); } });
  for (const t of ["pointerup", "pointercancel"]) box.addEventListener(t, () => { drag = null; });
  $("#lvSpin").addEventListener("click", () => { goal += Math.PI / 2; wake(); });
  zoom.addEventListener("input", () => { zGoal = +zoom.value; wake(); });
  const layers = [...stage.querySelectorAll("[data-layer]")];
  layers.forEach(c => c.addEventListener("change", () => { for (const i of LAYERS[c.dataset.layer]) want[i] = c.checked ? 1 : 0; wake(); }));

  /* ---- Quiz ---- */
  const ask = $("#lvAsk"), picks = $("#lvPicks"), said = $("#lvSaid"), next = $("#lvNext");
  let q = -1, score = 0;
  const pose = () => {
    const [name] = QUIZ[q]; glow = name; [zGoal, atGoal] = FOCUS[name]; zoom.value = zGoal; goal = Math.round(goal / (2 * Math.PI)) * 2 * Math.PI + .25; wake();
    ask.textContent = `${q + 1} of ${QUIZ.length}. What’s glowing?`; said.textContent = ""; next.hidden = true; picks.hidden = false;
    for (const b of picks.children) { b.disabled = false; b.removeAttribute("aria-pressed"); }
  };
  const asking = on => { if (on) hint.hidden = true; stage.classList.toggle("asking", on); if (stage.clientWidth < 700) { arrange(); lookAt(wins[on ? 0 : 2]); } };
  const rest = () => { glow = null; zGoal = 1; zoom.value = 1; wake(); picks.hidden = true; q = -1; asking(false); };
  quit = () => { if (q < 0) return; rest(); ask.textContent = "What’s glowing? Four quick questions on the 3D body."; said.textContent = ""; next.hidden = false; next.textContent = "Start the quiz"; };
  next.addEventListener("click", () => {
    if (q === QUIZ.length - 1) {
      rest();
      ask.textContent = `You got ${score} of ${QUIZ.length}.`; said.textContent = "Peel back the layers and try again."; next.textContent = "Start again"; return;
    }
    const first = q === -1; if (first) score = 0;
    q++; next.textContent = q === QUIZ.length - 1 ? "See my score" : "Next";
    show(wins[0], true); pose(); if (first) asking(true);
  });
  picks.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const [name, fact] = QUIZ[q], right = b.value === name;
    if (right) score++;
    b.setAttribute("aria-pressed", "true"); for (const x of picks.children) x.disabled = true;
    said.textContent = `${right ? "Right" : `Not quite, it’s the ${name}`}. ${fact}`; next.hidden = false; next.focus({ preventScroll: true });
  });
  next.disabled = false;
}
