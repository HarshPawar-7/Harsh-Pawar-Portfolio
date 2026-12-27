(() => {
  const $ = id => document.getElementById(id);
  const press = (group, btn) => group.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));

  /* ---- Marathi results: point at a cell to read it as a sentence ---- */
  const matrix = $("matrix"), note = $("matrixNote"), summary = note.textContent;
  const names = ["negative", "neutral", "positive"];
  matrix.querySelectorAll("tbody tr").forEach((row, r) => row.querySelectorAll("td").forEach((cell, c) => {
    const n = cell.textContent, btn = document.createElement("button");
    btn.type = "button"; btn.textContent = n;
    cell.replaceChildren(btn);
    const say = () => {
      note.textContent = r === c
        ? `${n} of 750 ${names[r]} tweets were labelled correctly.`
        : `${n} of 750 ${names[r]} tweets were mistaken for ${names[c]}.`;
    };
    btn.addEventListener("pointerenter", say);
    btn.addEventListener("focus", say);
    btn.addEventListener("click", say);
  }));
  matrix.addEventListener("pointerleave", () => { if (!matrix.contains(document.activeElement)) note.textContent = summary; });
  matrix.addEventListener("focusout", e => { if (!matrix.contains(e.relatedTarget)) note.textContent = summary; });

  /* ---- Body map: light up the pin that matches the label ---- */
  const plate = $("plate");
  let current;
  const light = e => {
    const id = e.type === "pointerleave" ? "" : e.target.closest("a")?.hash.slice(1) || e.target.closest(".pin")?.dataset.pin;
    if (id === current) return;
    current = id;
    plate.querySelectorAll(".pin").forEach(p => p.classList.toggle("on", p.dataset.pin === id));
    plate.dispatchEvent(new CustomEvent("light", { detail: id }));
  };
  // The pins are a mouse shortcut; the links beside them are what keyboards and screen readers use
  plate.addEventListener("click", e => { const p = e.target.closest(".pin"); if (p) plate.querySelector(`a[href="#${p.dataset.pin}"]`).click(); });
  plate.addEventListener("pointerover", light);
  plate.addEventListener("focusin", light);
  plate.addEventListener("pointerleave", light);

  // The 3D model is about 1.8 MB, so fetch it only when the section is close
  new IntersectionObserver((seen, io) => {
    if (!seen[0].isIntersecting) return;
    io.disconnect();
    import("./body.js").then(m => m.start(plate)).catch(() => {}); // the still image stays if this fails
  }, { rootMargin: "300px" }).observe(plate);

  /* ---- Try the Marathi model ---- */
  const box = $("tryText"), verdict = $("verdict"), rows = [...$("odds").children], goBtn = $("tryGo");
  let model;
  const check = async () => {
    const text = box.value.trim();
    if (!text) { verdict.textContent = "Write a sentence first, or pick an example."; box.focus(); return; }
    if (!model) verdict.textContent = "Loading the model…";
    try { model = await (model || import("./marathi-model.js").then(m => m.load())); }
    catch { model = null; verdict.textContent = "The model didn’t load. Check your connection and try again."; return; }
    if (box.value.trim() !== text) return; // the text changed while loading
    const { p, known } = model(text), best = p.indexOf(Math.max(...p));
    const readable = known && /[\u0900-\u097F]/.test(text);
    rows.forEach((row, i) => {
      row.classList.toggle("best", !!readable && i === best);
      row.querySelector("i").style.transform = `scaleX(${readable ? p[i] : 0})`;
      row.querySelector("span").textContent = readable ? Math.round(p[i] * 100) + "%" : "0%";
    });
    verdict.textContent = readable ? `It reads this as ${names[best]}.` : "This model only knows Marathi, so it can’t judge that. Try Devanagari text.";
  };
  goBtn.addEventListener("click", check);
  $("examples").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { box.value = b.dataset.text; check(); } });
  $("try").hidden = false;

  /* ---- VASUKI views ---- */
  const VIEWS = {
    front: ["assets/vasuki-front.webp", "Concept render of VASUKI from the front: a teal snake head with a camera set into its forehead"],
    side: ["assets/vasuki-side.webp", "Concept render of VASUKI from the side: a raised head, an electronics box and a tapering jointed tail"],
    sheet: ["assets/vasuki-sheet.webp", "Concept sheet showing VASUKI from the front, top, left and right"]
  };
  const views = $("views");
  views.addEventListener("click", e => {
    const btn = e.target.closest("button"); if (!btn) return;
    press(views, btn);
    [$("viewImg").src, $("viewImg").alt] = VIEWS[btn.dataset.view];
  });
  views.hidden = false;

  /* ---- Project filter, kept in the URL so a filtered list can be shared ---- */
  const filters = $("filters"), items = [...document.querySelectorAll(".gallery > li, .projects > li")];
  const filter = tag => {
    const btn = filters.querySelector(`[data-filter="${CSS.escape(tag)}"]`) || filters.firstElementChild;
    tag = btn.dataset.filter; press(filters, btn);
    items.forEach(li => { li.hidden = tag !== "all" && !li.dataset.tags.split(" ").includes(tag); });
    return tag;
  };
  const setFilter = tag => {
    tag = filter(tag);
    const url = new URL(location);
    tag === "all" ? url.searchParams.delete("show") : url.searchParams.set("show", tag);
    try { history.replaceState(null, "", url); } catch {}
    $("filterStatus").textContent = `${items.filter(li => !li.hidden).length} projects shown`;
  };
  filters.addEventListener("click", e => { const b = e.target.closest("button"); if (b) setFilter(b.dataset.filter); });
  filter(new URLSearchParams(location.search).get("show") || "all");
  filters.hidden = false;
  // A link to a project that is filtered out should still land on it
  const reveal = hash => { const el = hash.length > 1 && $(hash.slice(1)); if (el && el.hidden) setFilter("all"); };
  document.addEventListener("click", e => { const a = e.target.closest('a[href^="#"]'); if (a) reveal(a.getAttribute("href")); });

  /* ---- Find ---- */
  const dlg = $("find"), input = $("findInput"), list = $("findList");
  const targets = [
    ...[...document.querySelectorAll("main section[id]:not(.hero)")].map(s => [s.querySelector("h2").textContent, s.id]),
    ...[...document.querySelectorAll(".case, .gallery > li, .projects > li")].map(p => [p.querySelector("h3").textContent, p.id])
  ];
  let shown = [], active = 0;
  const mark = () => {
    [...list.children].forEach((li, i) => { li.setAttribute("aria-selected", String(i === active)); if (i === active) li.scrollIntoView({ block: "nearest" }); });
    shown.length ? input.setAttribute("aria-activedescendant", "opt" + active) : input.removeAttribute("aria-activedescendant");
  };
  const search = () => {
    const q = input.value.trim().toLowerCase();
    shown = targets.filter(([t]) => t.toLowerCase().includes(q)); active = 0;
    list.replaceChildren(...shown.map(([t], i) => {
      const li = document.createElement("li");
      li.id = "opt" + i; li.setAttribute("role", "option"); li.textContent = t;
      li.addEventListener("click", () => go(i));
      return li;
    }));
    $("findEmpty").textContent = shown.length ? "" : "Nothing by that name. Try “clinic” or “Marathi”.";
    mark();
  };
  const go = i => {
    if (!shown[i]) return;
    const hash = "#" + shown[i][1];
    dlg.close(); reveal(hash);
    // Re-setting the same hash does not scroll, so scroll explicitly
    location.hash = hash; $(hash.slice(1)).scrollIntoView();
  };
  const open = () => { if (dlg.open) return; input.value = ""; dlg.showModal(); search(); input.focus(); };
  $("findOpen").addEventListener("click", open);
  input.addEventListener("input", search);
  input.addEventListener("keydown", e => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && shown.length) { e.preventDefault(); active = (active + step + shown.length) % shown.length; mark(); }
    else if (e.key === "Enter") { e.preventDefault(); go(active); }
  });
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); dlg.open ? dlg.close() : open(); }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $("findKey").textContent = "⌘ K";
  $("findOpen").hidden = false;

  /* ---- Contact note ---- */
  const form = $("rx"), msg = $("rxMsg"), err = $("rxErr"), out = $("rxStatus");
  const clearErr = () => { err.textContent = ""; msg.removeAttribute("aria-invalid"); };
  msg.addEventListener("input", clearErr);
  // Returns the finished note, or nothing if the message is empty
  const compose = () => {
    out.replaceChildren();
    const data = new FormData(form), name = data.get("name").trim(), about = data.get("about"), text = data.get("message").trim();
    if (!text) { err.textContent = "Write a message first."; msg.setAttribute("aria-invalid", "true"); msg.focus(); return; }
    clearErr();
    return { subject: about ? `About ${about}` : "Hello from your portfolio", body: `Hi Harsh${name ? `, I’m ${name}` : ""}.\n\n${text}` };
  };
  const say = (...parts) => { const p = document.createElement("p"); p.append(...parts); out.append(p); };
  form.addEventListener("submit", e => {
    e.preventDefault();
    const note = compose(); if (!note) return;
    location.href = `mailto:kcharshpawar@gmail.com?subject=${encodeURIComponent(note.subject)}&body=${encodeURIComponent(note.body)}`;
    say("Your email app should open with the message ready to send. If it doesn’t, copy the message and send it to kcharshpawar@gmail.com.");
  });
  $("rxCopy").addEventListener("click", async () => {
    const note = compose(); if (!note) return;
    try { await navigator.clipboard.writeText(note.body); say("Copied. Send it to kcharshpawar@gmail.com."); }
    catch {
      const box = document.createElement("textarea");
      box.readOnly = true; box.rows = 5; box.value = note.body; box.setAttribute("aria-label", "Your message, ready to copy");
      say("Your browser blocked copying. Select the text below instead."); out.append(box); box.select();
    }
  });
  form.hidden = false;
})();
