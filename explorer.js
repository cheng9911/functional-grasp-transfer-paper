/* Interactive 4-Scenario Synchronized Video & Telemetry Explorer */

const DATA_URL = "assets/data/explorer-telemetry.json";
let TELEMETRY = {};

const SCENARIOS = {
  human: {
    title: "Bilateral Human Heterogeneity: Demonstration Specificity & 6-Shape Adaptation",
    subtitle: "3 demonstrators on one wooden spoon (left/top) · 6 InterHand2.6M shapes (162–200 mm) on one flask",
    subModeLabel: "View",
    subModes: [
      { id: "flask", label: "6 Human Shapes (Flask 162–200 mm)" },
      { id: "spoon", label: "3 Human Demonstrators (Wooden Spoon)" },
    ],
    defaultSub: "flask",
    hint: "All 6 target human shapes achieve 26/26 active-frame opposition passes.",
    takeaway:
      "Decoupling functional intent from human hand geometry restores 100% active-frame opposition across all 6,168 frames (up from 87.5%), cutting smallest-hand tip error from 20.28 mm to 0.94 mm via 32.4 mm wrist compensation.",
  },
  projection: {
    title: "Cross-Robot-Morphology: One Camera Grasp Projected to Five Mechanisms (6D–18D)",
    subtitle: "Compare fingertip Position tracking (4/39) against Two-Layer object-centric projection (38/39)",
    subModeLabel: "Method",
    subModes: [
      { id: "two", label: "Two-Layer Projection (Ours · 38/39)" },
      { id: "position", label: "Position Tracking (Baseline · 4/39)" },
      { id: "compare", label: "Focus Side-by-Side (Pick Hand)" },
    ],
    defaultSub: "two",
    hint: "Click any robot tile in Two-Layer or Position view to compare it side-by-side.",
    takeaway:
      "Tracking source fingertip coordinates during approach exhausts wrist and joint freedom once closure begins (Position passes 0–22/27 frames on camera; 4/39 overall). Two-layer projection keeps all five hands within bounds across all 27/27 closure-to-release frames (38/39 overall).",
  },
  load: {
    title: "Closed-Loop Load-Bearing Control: Stability (J) vs. Functional Grasp Geometry (G)",
    subtitle: "Matched perturbations under 10m N (gravity-equivalent) downward load on Shadow Hand · Live per-frame telemetry below each clip",
    subModeLabel: "Comparison",
    subModes: [
      { id: "spoon2141", label: "Exp 3 · Spoon 2141 (Bowl Drift vs. +Margins)" },
      { id: "bottle2294", label: "Exp 3 · Bottle 2294 (Cap Slip vs. +Margins)" },
      { id: "spoon1891", label: "Exp 2 · Spoon 1891 (Feedback vs. Open vs. Mapped)" },
    ],
    defaultSub: "spoon2141",
    hint: "Both Exp 3 policies pass pose stability (J=1), yet only margin-guided PPO preserves G=1.",
    takeaway:
      "Object-level pose stability (J) does not prevent fingers from invading working zones: 90.3% of baseline J \\ G failures already leave G by t = 3.0 s. Adding the six Stage 1 margins more than doubles J ∩ G (10.8% → 25.6%, 2.37×) while keeping J equal (72.3%).",
  },
  sharing: {
    title: "Cross-Embodiment Policy Sharing & Mounted 7-DoF ROCOS Execution",
    subtitle: "Single shared student across 5 hands on Vase 1949, plus smooth closed-gate 7-DoF arm–hand lifts",
    subModeLabel: "View",
    subModes: [
      { id: "five", label: "5-Hand Shared Student (Vase 1949)" },
      { id: "rocos_l20", label: "Mounted ROCOS + LinkerHand L20" },
      { id: "rocos_inspire", label: "Mounted ROCOS + Inspire Hand" },
    ],
    defaultSub: "five",
    hint: "All 5 hands pass J=1 under one shared network; mounted ROCOS stays strictly inside all 14 real joint limits.",
    takeaway:
      "One action-masked student matches four specialists on J (98.8% vs. 99.1%, within ±2 pp equivalence) and prevents catastrophic forgetting on 5th-hand adaptation (+89.0 pp via rehearsal), while exposing the sharper cross-hand boundary for full 4-relation geometry G.",
  },
};

const HANDS_ORDER = [
  { key: "shadow", name: "Shadow (18D)", posPass: "6/27", twoPass: "27/27" },
  { key: "svh", name: "SVH (9D)", posPass: "0/27", twoPass: "27/27" },
  { key: "ability", name: "Ability (6D)", posPass: "14/27", twoPass: "27/27" },
  { key: "inspire", name: "Inspire (6D)", posPass: "22/27", twoPass: "27/27" },
  { key: "linker", name: "Linker L20 (16D)", posPass: "19/27", twoPass: "27/27" },
];

const FLASK_SHAPES = [
  { key: "flask_right_native_1", title: "162.0 mm · InterHand S16", note: "Smallest · 32.4 mm wrist shift" },
  { key: "flask_right_native_5", title: "169.4 mm · InterHand S6", note: "26/26 active frames pass" },
  { key: "flask_right_native_3", title: "174.2 mm · InterHand S15", note: "26/26 active frames pass" },
  { key: "flask_right_native_4", title: "181.4 mm · InterHand S17", note: "26/26 active frames pass" },
  { key: "flask_right_native_0", title: "186.9 mm · InterHand S2", note: "26/26 active frames pass" },
  { key: "flask_right_native_2", title: "199.5 mm · InterHand S22", note: "Largest · 26/26 pass" },
];

const SPOON_DEMOS = [
  { key: "spoon_2141", title: "P0003 · 172 mm", tag: "Thumb + Mid, Ring", note: "Left hand · distinct opposition" },
  { key: "spoon_1891", title: "P0001 · 181 mm", tag: "Thumb + Index", note: "Right hand · pinch on handle" },
  { key: "spoon_3261", title: "P0015 · 202 mm", tag: "Thumb + Mid, Ring, Little", note: "Right hand · 3-finger support" },
];

let state = {
  scenario: "load",
  sub: "spoon2141",
  focusHand: "svh",
  playing: true,
  speed: 1.0,
};

const stageGrid = document.getElementById("stage-grid");
const subEl = document.getElementById("explorer-sub");
const titleEl = document.getElementById("stage-title");
const subtitleEl = document.getElementById("stage-subtitle");
const takeawayEl = document.getElementById("explorer-takeaway");
const playBtn = document.getElementById("exp-play");
const speedBtn = document.getElementById("exp-speed");
const scrubEl = document.getElementById("exp-scrub");
const timeOut = document.getElementById("exp-time");
const tabBtns = [...document.querySelectorAll(".scenario-tabs button")];

let activeVideos = [];
let rafId = null;

function getTilesForState() {
  if (state.scenario === "human") {
    if (state.sub === "spoon") {
      return {
        gridClass: "cols-3",
        tiles: SPOON_DEMOS.map((d) => ({
          key: d.key,
          title: d.title,
          tag: d.tag,
          tagClass: "tag-human",
          tone: "tone-human",
          footLeft: d.note,
          footRight: "HOT3D native fit",
        })),
      };
    }
    return {
      gridClass: "cols-6",
      tiles: FLASK_SHAPES.map((s, idx) => ({
        key: s.key,
        title: s.title,
        tag: "26/26 PASS",
        tagClass: "tag-ok",
        tone: idx === 0 ? "tone-ours" : "",
        footLeft: s.note,
        footRight: "Tip err < 1 mm",
      })),
    };
  }

  if (state.scenario === "projection") {
    if (state.sub === "compare") {
      const h = HANDS_ORDER.find((x) => x.key === state.focusHand) || HANDS_ORDER[1];
      return {
        gridClass: "cols-3",
        tiles: [
          {
            key: "camera_source",
            title: "Human Reference",
            tag: "SOURCE",
            tagClass: "tag-human",
            tone: "tone-human",
            footLeft: "ContactPose P21",
            footRight: "27 closure–release frames",
          },
          {
            key: `camera_${h.key}_position`,
            title: `${h.name} · Position`,
            tag: `${h.posPass} PASS`,
            tagClass: "tag-fail",
            tone: "tone-fail",
            footLeft: "Fingertip tracking",
            footRight: h.key === "svh" ? "Axis err 94.5°" : "Loses opposition",
          },
          {
            key: `camera_${h.key}_two`,
            title: `${h.name} · Two-Layer`,
            tag: `${h.twoPass} PASS`,
            tagClass: "tag-ok",
            tone: "tone-ours",
            footLeft: "Object-centric envelope",
            footRight: "Within bounds",
          },
        ],
      };
    }
    const isTwo = state.sub === "two";
    return {
      gridClass: "proj-grid",
      tiles: [
        {
          key: "camera_source",
          title: "Human Source",
          tag: "REF",
          tagClass: "tag-human",
          tone: "tone-human",
          footLeft: "Camera grasp",
          footRight: "27/27",
        },
        ...HANDS_ORDER.map((h) => ({
          key: `camera_${h.key}_${isTwo ? "two" : "position"}`,
          title: h.name,
          tag: isTwo ? h.twoPass : h.posPass,
          tagClass: isTwo ? "tag-ok" : "tag-fail",
          tone: isTwo ? "tone-ours" : h.key === "svh" ? "tone-fail" : "tone-warn",
          footLeft: isTwo ? "All bounds" : "Tracking",
          footRight: "Click to focus",
          onClickHand: h.key,
        })),
      ],
    };
  }

  if (state.scenario === "load") {
    if (state.sub === "spoon1891") {
      return {
        gridClass: "cols-3",
        tiles: [
          {
            key: "1891_shadow_feedback_47019_a0.22_s0.1",
            title: "Mapped + Feedback Only",
            tag: "DROP · H=0",
            tagClass: "tag-fail",
            tone: "tone-fail",
            live: "exp2",
          },
          {
            key: "1891_shadow_open_47019_a0.22_s0.1",
            title: "Partially Open PPO (7.6M)",
            tag: "DROP · H=0",
            tagClass: "tag-fail",
            tone: "tone-fail",
            live: "exp2",
          },
          {
            key: "1891_shadow_mapped_47019_a0.22_s0.1",
            title: "Mapped + Residual PPO (Ours)",
            tag: "HOLD · J=1",
            tagClass: "tag-ok",
            tone: "tone-ours",
            live: "exp2",
          },
        ],
      };
    }
    if (state.sub === "bottle2294") {
      return {
        gridClass: "cols-2",
        tiles: [
          {
            key: "2294_shadow_base_47037",
            title: "Stability-Only PPO (Base)",
            tag: "J=1 · G=0 · CAP OBSTRUCTED",
            tagClass: "tag-warn",
            tone: "tone-fail",
            live: "exp3",
          },
          {
            key: "2294_shadow_margin_47037",
            title: "Margin-Guided PPO (+gᵢ · Ours)",
            tag: "J=1 · G=1 · CAP CLEAR",
            tagClass: "tag-ok",
            tone: "tone-ours",
            live: "exp3",
          },
        ],
      };
    }
    return {
      gridClass: "cols-2",
      tiles: [
        {
          key: "2141_shadow_base_47082",
          title: "Stability-Only PPO (Base)",
          tag: "J=1 · G=0 · BOWL INVASION",
          tagClass: "tag-warn",
          tone: "tone-fail",
          live: "exp3",
        },
        {
          key: "2141_shadow_margin_47082",
          title: "Margin-Guided PPO (+gᵢ · Ours)",
          tag: "J=1 · G=1 · HANDLE PRESERVED",
          tagClass: "tag-ok",
          tone: "tone-ours",
          live: "exp3",
        },
      ],
    };
  }

  // Scenario 4: sharing & mounted ROCOS
  if (state.sub === "rocos_l20") {
    return {
      gridClass: "cols-2",
      tiles: [
        {
          key: "closed_gate_l20_clear432_17_2_.65_wide",
          title: "ROCOS 7-DoF Wide · LinkerHand L20",
          tag: "J=1 · REAL LIMITS",
          tagClass: "tag-ok",
          tone: "tone-ours",
          live: "rocos",
        },
        {
          key: "closed_gate_l20_clear432_17_2_.65_close",
          title: "Grasp Close-Up · LinkerHand L20",
          tag: "−90.2% RMS ACCEL",
          tagClass: "tag-info",
          tone: "tone-ours",
          live: "rocos",
        },
      ],
    };
  }
  if (state.sub === "rocos_inspire") {
    return {
      gridClass: "cols-2",
      tiles: [
        {
          key: "closed_gate_inspire_clear432_11_5_.65_wide",
          title: "ROCOS 7-DoF Wide · Inspire RH56E2",
          tag: "J=1 · REAL LIMITS",
          tagClass: "tag-ok",
          tone: "tone-ours",
          live: "rocos",
        },
        {
          key: "closed_gate_inspire_clear432_11_5_.65_close",
          title: "Grasp Close-Up · Inspire RH56E2",
          tag: "−89.8% RMS ACCEL",
          tagClass: "tag-info",
          tone: "tone-ours",
          live: "rocos",
        },
      ],
    };
  }
  return {
    gridClass: "cols-5",
    tiles: [
      { key: "1949_shadow_shared_2038296720_a0.16", title: "Shadow (18D)", tag: "J=1 · G=1", tagClass: "tag-ok", tone: "tone-ours", live: "shared" },
      { key: "1949_svh_shared_2038296720_a0.16", title: "SVH (9D)", tag: "J=1 · G=0", tagClass: "tag-info", tone: "", live: "shared" },
      { key: "1949_ability_shared_2038296720_a0.16", title: "Ability (6D)", tag: "J=1 · G=0", tagClass: "tag-info", tone: "", live: "shared" },
      { key: "1949_inspire_shared_2038296720_a0.16", title: "Inspire (6D)", tag: "J=1 · G=0", tagClass: "tag-info", tone: "", live: "shared" },
      { key: "1949_linker_shared_2038296720_a0.16", title: "Linker L20 (16D)", tag: "J=1 · G=0", tagClass: "tag-info", tone: "", live: "shared" },
    ],
  };
}

function renderSubControls() {
  const cfg = SCENARIOS[state.scenario];
  subEl.innerHTML = "";
  const lbl = document.createElement("span");
  lbl.className = "sub-label";
  lbl.textContent = `${cfg.subModeLabel}:`;
  subEl.appendChild(lbl);

  const grp = document.createElement("div");
  grp.className = "chip-group";
  for (const m of cfg.subModes) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = m.label;
    b.setAttribute("aria-pressed", String(state.sub === m.id));
    b.addEventListener("click", () => {
      state.sub = m.id;
      renderAll();
    });
    grp.appendChild(b);
  }
  subEl.appendChild(grp);

  // Hand selector when in 5-hand Focus Side-by-Side mode
  if (state.scenario === "projection" && state.sub === "compare") {
    const hSel = document.createElement("select");
    hSel.setAttribute("aria-label", "Select robot hand to compare");
    hSel.style.marginLeft = "6px";
    hSel.style.padding = "5px 10px";
    hSel.style.borderRadius = "6px";
    hSel.style.border = "1px solid var(--border)";
    hSel.style.background = "var(--white)";
    for (const h of HANDS_ORDER) {
      const opt = document.createElement("option");
      opt.value = h.key;
      opt.textContent = h.name;
      opt.selected = h.key === state.focusHand;
      hSel.appendChild(opt);
    }
    hSel.addEventListener("change", () => {
      state.focusHand = hSel.value;
      renderStage();
    });
    subEl.appendChild(hSel);
  }

  const hint = document.createElement("span");
  hint.className = "hint";
  hint.textContent = cfg.hint;
  subEl.appendChild(hint);
}

function sampleSeries(key, t) {
  const entry = TELEMETRY[key];
  if (!entry || !entry.series || !entry.series.length) return null;
  const s = entry.series;
  // Binary search nearest timestamp
  let lo = 0, hi = s.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (s[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  return s[lo];
}

function updateLiveTelemetry() {
  const lead = activeVideos[0];
  if (!lead) return;
  const dur = lead.duration || 1;
  const t = lead.currentTime || 0;
  if (Number.isFinite(dur) && dur > 0) {
    scrubEl.value = String(Math.round((t / dur) * 1000));
    timeOut.textContent = `${t.toFixed(2)} / ${dur.toFixed(1)} s`;
  }

  for (const v of activeVideos) {
    const foot = v._footEl;
    const mode = v.dataset.live;
    if (!foot || !mode) continue;
    const pt = sampleSeries(v.dataset.key, v.currentTime || 0);
    if (!pt) continue;
    if (mode === "exp3") {
      const dr = pt.dr !== undefined ? `${pt.dr.toFixed(1)} mm` : "—";
      const cl = pt.cl !== undefined ? `${pt.cl.toFixed(1)} mm` : "—";
      const clCls = pt.cl !== undefined && pt.cl < 0 ? "bad" : "good";
      foot.innerHTML = `<span>Drift <b>${dr}</b></span><span>Clearance <b class="${clCls}">${cl}</b></span><span>G <b class="${pt.G ? "good" : "bad"}">${pt.G ? "PASS" : "OUT"}</b></span>`;
    } else if (mode === "exp2") {
      const hCls = pt.h < -50 ? "bad" : pt.h >= 50 ? "good" : "";
      foot.innerHTML = `<span>Phase <b>${pt.p || "run"}</b></span><span>Lift <b class="${hCls}">${pt.h.toFixed(1)} mm</b></span><span>J <b class="${pt.J ? "good" : "bad"}">${pt.J ? "PASS" : "FAIL"}</b></span>`;
    } else if (mode === "shared") {
      foot.innerHTML = `<span>Lift <b>${pt.h.toFixed(0)} mm</b></span><span>Err <b>${pt.pe.toFixed(1)} mm</b></span>`;
    } else if (mode === "rocos") {
      foot.innerHTML = `<span>Phase <b>${pt.p || "hold"}</b></span><span>Lift <b class="good">${pt.h.toFixed(1)} mm</b></span><span>Pose err <b>${pt.pe.toFixed(1)} mm</b></span>`;
    }
  }
  rafId = requestAnimationFrame(updateLiveTelemetry);
}

function renderStage() {
  if (rafId) cancelAnimationFrame(rafId);
  const cfg = SCENARIOS[state.scenario];
  const { gridClass, tiles } = getTilesForState();
  titleEl.textContent = cfg.title;
  subtitleEl.textContent = cfg.subtitle;
  takeawayEl.textContent = cfg.takeaway;

  stageGrid.className = `tile-grid ${gridClass}`;
  stageGrid.innerHTML = "";
  activeVideos = [];

  for (const tile of tiles) {
    const card = document.createElement("figure");
    card.className = `clip-tile ${tile.tone || ""} ${tile.onClickHand ? "clickable" : ""}`;
    if (tile.onClickHand) {
      card.title = `Click to compare ${tile.title} side-by-side`;
      card.addEventListener("click", () => {
        state.focusHand = tile.onClickHand;
        state.sub = "compare";
        renderAll();
      });
    }

    const head = document.createElement("div");
    head.className = "tile-head";
    head.innerHTML = `<span>${tile.title}</span><span class="tag ${tile.tagClass || "tag-info"}">${tile.tag}</span>`;

    const video = document.createElement("video");
    video.src = `assets/clips/${tile.key}.mp4`;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.playbackRate = state.speed;
    video.dataset.key = tile.key;
    if (tile.live) video.dataset.live = tile.live;

    const foot = document.createElement("figcaption");
    foot.className = "tile-foot";
    if (tile.live) {
      foot.innerHTML = `<span>Syncing telemetry…</span>`;
    } else {
      foot.innerHTML = `<span>${tile.footLeft || ""}</span><b>${tile.footRight || ""}</b>`;
    }
    video._footEl = foot;

    card.appendChild(head);
    card.appendChild(video);
    card.appendChild(foot);
    stageGrid.appendChild(card);
    activeVideos.push(video);
  }

  // Start synchronized playback
  if (state.playing) {
    for (const v of activeVideos) {
      v.play().catch(() => {});
    }
  }
  playBtn.textContent = state.playing ? "Pause" : "Play";
  rafId = requestAnimationFrame(updateLiveTelemetry);
}

function renderAll() {
  for (const b of tabBtns) {
    b.setAttribute("aria-selected", String(b.dataset.scenario === state.scenario));
  }
  renderSubControls();
  renderStage();
}

for (const b of tabBtns) {
  b.addEventListener("click", () => {
    state.scenario = b.dataset.scenario;
    state.sub = SCENARIOS[state.scenario].defaultSub;
    renderAll();
  });
}

playBtn.addEventListener("click", () => {
  state.playing = !state.playing;
  for (const v of activeVideos) {
    if (state.playing) v.play().catch(() => {});
    else v.pause();
  }
  playBtn.textContent = state.playing ? "Pause" : "Play";
});

speedBtn.addEventListener("click", () => {
  state.speed = state.speed === 1.0 ? 0.5 : 1.0;
  speedBtn.textContent = `${state.speed.toFixed(1)}×`;
  for (const v of activeVideos) v.playbackRate = state.speed;
});

scrubEl.addEventListener("input", () => {
  const frac = Number(scrubEl.value) / 1000;
  for (const v of activeVideos) {
    if (Number.isFinite(v.duration) && v.duration > 0) {
      v.currentTime = frac * v.duration;
    }
  }
});

// Compact 34 s Hero Loop Play/Pause toggle
const heroLoop = document.getElementById("hero-loop");
const heroToggle = document.getElementById("hero-toggle");
if (heroLoop && heroToggle) {
  heroToggle.addEventListener("click", () => {
    if (heroLoop.paused) {
      heroLoop.play().catch(() => {});
      heroToggle.textContent = "Pause";
    } else {
      heroLoop.pause();
      heroToggle.textContent = "Play";
    }
  });
}

// Load telemetry pack then initialize default view (Scenario 3: Stability vs Fidelity, or Scenario 1)
// Default to Scenario 1 (Cross-Human) so visitors follow Stage 1 -> Stage 2 -> Sharing cleanly!
state.scenario = "human";
state.sub = SCENARIOS.human.defaultSub;

fetch(DATA_URL)
  .then((r) => r.json())
  .then((data) => {
    TELEMETRY = data;
    renderAll();
  })
  .catch(() => {
    renderAll();
  });
