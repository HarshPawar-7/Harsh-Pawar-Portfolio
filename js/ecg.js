/* ECG strip. Scale: 1 mm = 5 px, so 25 mm/s = 125 px/s and 10 mm/mV = 50 px/mV.
   The grid is CSS (.paper); this file only draws the pen line. */
(() => {
  const canvas = document.getElementById("trace");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const PX_PER_S = 125, PX_PER_MV = 50, PEN_DELAY = 0.35, IDLE_STOP = 2.5, MIN_TAPS = 5;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w = 0, h = 0, beats = [], drawnTo = Infinity, frame = 0;

  // One heartbeat as a sum of bumps: [offset from R peak (s), height (mV), width (s)]
  const BUMPS = [[-0.17, 0.13, 0.024], [-0.032, -0.13, 0.009], [0, 1.15, 0.0105], [0.032, -0.28, 0.0105], [0.25, 0.27, 0.042]];
  const mv = t => {
    let v = 0;
    for (const b of beats) {
      const d = t - b;
      if (d < -0.3 || d > 0.45) continue;
      for (const [o, a, s] of BUMPS) v += a * Math.exp(-((d - o) ** 2) / (2 * s * s));
    }
    return v;
  };

  // Resting rhythm, about 72 bpm, with the slight unevenness breathing causes
  const resting = () => {
    const out = [];
    for (let t = 0.45, i = 0; t < w / PX_PER_S + 1; i++) { out.push(t); t += 0.833 + 0.045 * Math.sin(i * 1.3); }
    return out;
  };

  const render = () => {
    ctx.clearRect(0, 0, w, h);
    const end = Math.min(w, drawnTo * PX_PER_S), base = h * 0.64;
    if (end <= 0) return;
    ctx.beginPath();
    for (let x = 0; x <= end; x += 0.5) ctx.lineTo(x, base - mv(x / PX_PER_S) * PX_PER_MV);
    ctx.stroke();
  };

  const fit = () => {
    const box = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    w = box.width; h = box.height;
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.strokeStyle = getComputedStyle(canvas).color;
    ctx.lineWidth = 2.2; ctx.lineJoin = "round";
  };

  let mode = "resting";
  fit(); beats = resting();
  if (still) render();
  else {
    // The strip draws itself once on load, then stops
    const t0 = performance.now(), total = w / PX_PER_S;
    const intro = now => {
      const k = Math.min(1, (now - t0) / 2200);
      drawnTo = k < 1 ? total * k : Infinity;
      render();
      if (k < 1) frame = requestAnimationFrame(intro);
    };
    frame = requestAnimationFrame(intro);
  }

  new ResizeObserver(() => {
    if (canvas.getBoundingClientRect().width === w) return;
    fit();
    if (mode === "resting") beats = resting();
    render();
  }).observe(canvas);

  /* ---- Tap your pulse ---- */
  const tap = document.getElementById("tap"), help = document.getElementById("pulseHelp"), status = document.getElementById("pulseStatus");
  let start = 0, last = 0;

  const finish = () => {
    mode = "done"; tap.textContent = "Tap again";
    let msg = `That was too short to measure. Tap at least ${MIN_TAPS} beats in a row.`;
    if (beats.length >= MIN_TAPS) {
      const bpm = Math.round(60 * (beats.length - 1) / (beats.at(-1) - beats[0]));
      msg = bpm > 220 ? "That’s faster than a heart can go. Try once more, one tap per beat."
        : `About ${bpm} beats per minute, from ${beats.length} taps. A typical resting adult is between 60 and 100.`;
      if (bpm <= 220) dispatchEvent(new CustomEvent("pulse", { detail: bpm }));
      if (bpm <= 220 && !still) msg += " Scroll down and the heart will beat at your pace.";
    }
    help.textContent = msg; status.textContent = msg;
  };

  const record = now => {
    const t = (now - start) / 1000;
    drawnTo = t - PEN_DELAY; // the pen lags so the P wave can come before the tap
    render();
    if (t - last > IDLE_STOP || drawnTo * PX_PER_S >= w) finish();
    else frame = requestAnimationFrame(record);
  };

  const beat = () => {
    const now = performance.now();
    if (mode !== "recording") {
      cancelAnimationFrame(frame);
      mode = "recording"; beats = []; start = now - 450; status.textContent = "";
      frame = requestAnimationFrame(record);
    }
    last = (now - start) / 1000;
    beats.push(last);
    tap.textContent = "Keep tapping";
    const left = MIN_TAPS - beats.length;
    help.textContent = left > 0 ? `${left} more ${left === 1 ? "beat" : "beats"} to get a reading.` : "Stop whenever you like.";
  };
  // Pointer: time from the press. Keyboard and assistive tech arrive as click with detail 0.
  tap.addEventListener("pointerdown", e => { if (e.button === 0) beat(); });
  tap.addEventListener("click", e => { if (e.detail === 0) beat(); });
  document.getElementById("pulse").hidden = false;

  /* ---- Paper colour ---- */
  const pick = document.getElementById("paperPick");
  const theme = document.querySelector('meta[name="theme-color"]');
  const setPaper = v => {
    document.documentElement.dataset.paper = v;
    theme.content = getComputedStyle(document.documentElement).getPropertyValue("--tint").trim();
  };
  try {
    const saved = pick.querySelector(`input[value="${localStorage.getItem("paper")}"]`);
    if (saved) { saved.checked = true; setPaper(saved.value); }
  } catch {}
  pick.addEventListener("change", e => {
    setPaper(e.target.value);
    try { localStorage.setItem("paper", e.target.value); } catch {}
  });
  pick.hidden = false;
})();
