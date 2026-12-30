/* View router, lazy poster-to-video players, chapter jumps, and 50 Hz SVG telemetry charts */

const players = [...document.querySelectorAll("[data-player] video")];

function activatePlayer(container, seekTime = null) {
  const video = container.querySelector("video");
  const poster = container.querySelector(".demo-poster");
  if (!video) return;
  if (poster) poster.hidden = true;
  video.hidden = false;
  for (const other of players) {
    if (other !== video) other.pause();
  }
  const doSeekAndPlay = () => {
    if (seekTime !== null && Number.isFinite(seekTime)) {
      video.currentTime = seekTime;
    }
    video.play().catch(() => {});
  };
  if (seekTime !== null && video.readyState < 1) {
    video.addEventListener("loadedmetadata", doSeekAndPlay, { once: true });
    video.load();
  } else {
    doSeekAndPlay();
  }
}

for (const video of players) {
  const container = video.closest("[data-player]");
  const playLink = container.querySelector(".play");
  if (playLink) {
    playLink.addEventListener("click", (event) => {
      if (!video.canPlayType("video/mp4") || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activatePlayer(container);
      video.focus();
    });
  }
  video.addEventListener("play", () => {
    for (const other of players) {
      if (other !== video) other.pause();
    }
  });
}

// Master video chapter jump buttons
const masterContainer = document.querySelector('[data-player="master"]');
for (const btn of document.querySelectorAll(".chapter-btn")) {
  btn.addEventListener("click", () => {
    if (!masterContainer) return;
    activatePlayer(masterContainer, Number(btn.dataset.seek || 0));
  });
}

// View switching & deep-link routing
const views = [...document.querySelectorAll("[data-view]")];
const resultPanels = [...document.querySelectorAll("[data-result]")];
const resultLinks = [...document.querySelectorAll(".result-menu a")];
const jumpLinks = [...document.querySelectorAll("[data-jump]")];

function showView() {
  const key = location.hash.slice(1);
  const resPanel = resultPanels.find((p) => p.dataset.result === key);
  const viewKey = resPanel ? "results" : key;
  const activeNav = views.find((a) => a.dataset.view === viewKey) || views[0];
  const activeRes = resPanel || resultPanels[0];

  for (const panel of resultPanels) {
    panel.hidden = panel !== activeRes;
  }
  for (const link of resultLinks) {
    if (link.hash === "#" + activeRes.dataset.result) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  }

  for (const link of views) {
    const sec = document.getElementById(link.dataset.view);
    const isTarget = link === activeNav;
    sec.hidden = !isTarget;
    if (!isTarget) {
      link.removeAttribute("aria-current");
      sec.querySelectorAll("video").forEach((v) => v.pause());
    } else {
      link.setAttribute("aria-current", "page");
    }
  }

  // Resume compact hero video gently when returning to Explorer
  if (activeNav.dataset.view === "explorer") {
    const hero = document.getElementById("hero-loop");
    const heroBtn = document.getElementById("hero-toggle");
    if (hero && heroBtn && heroBtn.textContent === "Pause") {
      hero.play().catch(() => {});
    }
  }
  window.scrollTo(0, 0);
}

for (const link of [...views, ...resultLinks, ...jumpLinks]) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const targetHash = link.hash || "#" + link.dataset.jump;
    if (targetHash !== location.hash) history.pushState(null, "", targetHash);
    showView();
  });
}
window.addEventListener("hashchange", showView);
showView();

// Interactive 50 Hz Force-Closure Telemetry SVG Charts (Vase 2743)
function renderForceChart(svgId, readoutId, trace) {
  const svg = document.getElementById(svgId);
  const readout = document.getElementById(readoutId);
  if (!svg || !trace) return;

  const W = 520, H = 220;
  const pad = { l: 38, r: 12, t: 16, b: 28 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const tMax = Math.max(28, trace.t[trace.t.length - 1] || 28);
  const yMax = 6.0;
  const sx = (t) => pad.l + (t / tMax) * pw;
  const sy = (v) => pad.t + ph - (Math.min(yMax, Math.max(0, v)) / yMax) * ph;

  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}) => {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  };
  svg.innerHTML = "";

  // Horizontal grid + Y labels
  for (let yv = 0; yv <= 6; yv += 2) {
    const yy = sy(yv);
    svg.appendChild(el("line", { x1: pad.l, y1: yy, x2: W - pad.r, y2: yy, stroke: "#e2e8f0", "stroke-width": 1 }));
    const txt = el("text", { x: pad.l - 6, y: yy + 4, "text-anchor": "end", fill: "#64748b", "font-size": 10.5 });
    txt.textContent = yv;
    svg.appendChild(txt);
  }
  // X axis labels
  for (let tv = 0; tv <= 28; tv += 7) {
    const xx = sx(tv);
    const txt = el("text", { x: xx, y: H - 8, "text-anchor": "middle", fill: "#64748b", "font-size": 10.5 });
    txt.textContent = `${tv} s`;
    svg.appendChild(txt);
  }

  // Lift & Hold vertical markers
  for (const [tMark, lbl] of [[trace.lift_s, "Lift"], [trace.hold_s, "Hold end"]]) {
    const xm = sx(tMark);
    svg.appendChild(el("line", { x1: xm, y1: pad.t, x2: xm, y2: H - pad.b, stroke: "#94a3b8", "stroke-width": 1.2, "stroke-dasharray": "4 3" }));
    const txt = el("text", { x: xm + 4, y: pad.t + 11, fill: "#475569", "font-size": 10, "font-weight": 600 });
    txt.textContent = lbl;
    svg.appendChild(txt);
  }

  // Target band (0.6 - 1.5 subtle highlight)
  svg.appendChild(el("rect", {
    x: pad.l, y: sy(1.6), width: pw, height: sy(0.5) - sy(1.6),
    fill: "rgba(15, 118, 110, 0.08)",
  }));

  // Draw Middle/Ring/Little first (subtle teal/slate), then Index (blue), then Thumb (amber) on top
  const seriesOrder = [
    { idx: 4, color: "#94a3b8", w: 1.2, opacity: 0.7 },
    { idx: 3, color: "#64748b", w: 1.2, opacity: 0.7 },
    { idx: 2, color: "#0f766e", w: 1.5, opacity: 0.85 },
    { idx: 1, color: "#164caa", w: 2.0, opacity: 0.95 },
    { idx: 0, color: "#d97706", w: 2.3, opacity: 1.0 },
  ];
  for (const s of seriesOrder) {
    const pts = trace.t.map((t, i) => `${sx(t).toFixed(1)},${sy(trace.y[i][s.idx]).toFixed(1)}`).join(" ");
    svg.appendChild(el("polyline", {
      points: pts,
      fill: "none",
      stroke: s.color,
      "stroke-width": s.w,
      "stroke-opacity": s.opacity,
      "stroke-linejoin": "round",
    }));
  }

  // Hover crosshair
  const cursor = el("line", { x1: pad.l, y1: pad.t, x2: pad.l, y2: H - pad.b, stroke: "#17243b", "stroke-width": 1, opacity: 0 });
  svg.appendChild(cursor);
  const overlay = el("rect", { x: pad.l, y: pad.t, width: pw, height: ph, fill: "transparent", style: "cursor:crosshair" });
  svg.appendChild(overlay);

  overlay.addEventListener("mousemove", (evt) => {
    const rect = svg.getBoundingClientRect();
    const xSvg = ((evt.clientX - rect.left) / rect.width) * W;
    const tHover = Math.max(0, Math.min(tMax, ((xSvg - pad.l) / pw) * tMax));
    let lo = 0, hi = trace.t.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (trace.t[mid] < tHover) lo = mid + 1;
      else hi = mid;
    }
    const cx = sx(trace.t[lo]);
    cursor.setAttribute("x1", cx);
    cursor.setAttribute("x2", cx);
    cursor.setAttribute("opacity", "0.75");
    const v = trace.y[lo];
    readout.textContent = `t=${trace.t[lo].toFixed(1)}s | Thumb ${v[0].toFixed(2)} · Index ${v[1].toFixed(2)} · Mid ${v[2].toFixed(2)} · Ring ${v[3].toFixed(2)} · Little ${v[4].toFixed(2)}`;
  });
  overlay.addEventListener("mouseleave", () => {
    cursor.setAttribute("opacity", "0");
    readout.textContent = "Hover to inspect 50 Hz normalized sensor readings.";
  });
}

fetch("assets/data/force-telemetry-2743.json")
  .then((r) => r.json())
  .then((traces) => {
    if (traces[0]) renderForceChart("chart-openloop", "readout-openloop", traces[0]);
    if (traces[1]) renderForceChart("chart-force", "readout-force", traces[1]);
  })
  .catch(() => {});
