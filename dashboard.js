"use strict";

const API = "https://results.kaarentenson.win/api";
const TEAM_COLOURS = ["#1F5C99", "#B5482A"];
const GREY = "#B9AA90";
const STATS = {
  provinces: "Provintsid",
  income: "Sissetulek",
  research: "Teadustöö",
  army_size: "Armee suurus",
  thrones: "Troonid",
  ascension_points: "Ülenemispunktid",
  forts: "Kindlused",
  gem_income: "Kalliskivide sissetulek",
  blood_income: "Vereorjade sissetulek",
  dominion: "Mõjuvõim",
};
const STEPPED = new Set(["thrones", "ascension_points", "forts"]);

const $ = (id) => document.getElementById(id);
const format = (v) => (v == null ? "–" : Number(v).toLocaleString("et-EE"));

let game = null;    // the game on screen
let request = 0;    // ignores answers that arrive after a newer choice
let player = null;  // nickname of the chosen player, if any
const playerCache = new Map();

/* ---------- small helpers ---------- */

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children); // strings become text nodes, never HTML
  return node;
}

function svg(tag, attrs = {}, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
}

function key(colour) {
  const node = el("span", { class: "key" });
  node.style.borderColor = colour;
  return node;
}

function duration(seconds) {
  if (seconds == null) return "–";
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} t ${min % 60} min`;
}

async function getJSON(path) {
  let res;
  try {
    res = await fetch(API + path);
  } catch {
    throw new Error("API-ga ei saanud ühendust. Kontrolli internetiühendust.");
  }
  if (res.status === 429) throw new Error("Liiga palju päringuid. Oota minut ja laadi leht uuesti.");
  if (!res.ok) throw new Error(`API vastas veaga (${res.status}).`);
  return res.json();
}

function showMessage(text) {
  $("message").textContent = text;
  $("message").hidden = !text;
}

/* ---------- data ---------- */

const isTeamGame = () => game.teams.length === 2;
const teamIndex = (nation) => game.teams.findIndex((t) => t.members.includes(nation.id));
const nationColour = (nation) => (isTeamGame() ? TEAM_COLOURS[teamIndex(nation)] || GREY : TEAM_COLOURS[0]);

function nationPoints(nation, stat) {
  return nation.scores
    // An eliminated nation's line stops at its last turn instead of running along zero.
    .filter((s) => s[stat] != null && (nation.alive || s.turn <= nation.last_turn))
    .map((s) => ({ turn: s.turn, value: s[stat] }));
}

function teamPoints(team, stat) {
  // The API has no per-turn thrones for teams, so missing stats are summed from the members.
  const members = game.nations.filter((n) => team.members.includes(n.id));
  return team.scores.map((s) => ({
    turn: s.turn,
    value: s[stat] ?? members.reduce((sum, n) => sum + (n.scores.find((x) => x.turn === s.turn)?.[stat] ?? 0), 0),
  }));
}

function mainSeries(stat) {
  if (isTeamGame()) {
    return game.teams.map((t, i) => ({ name: t.name, colour: TEAM_COLOURS[i], label: true, points: teamPoints(t, stat) }));
  }
  const chosen = $("highlight").value;
  return game.nations
    .map((n) => {
      const on = String(n.id) === chosen;
      return { name: n.name, colour: on ? TEAM_COLOURS[0] : GREY, label: on, points: nationPoints(n, stat) };
    })
    .sort((a, b) => a.label - b.label); // highlighted line is drawn last, on top
}

/* ---------- chart: lines, or bars when `bars` is set ---------- */

function axisTicks(max, count) {
  const raw = Math.max(max, 1) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw));
  const ticks = [];
  for (let v = 0; v < max + step; v += step) ticks.push(v);
  return ticks;
}

function lineChart(box, { series, height, max, turns, stepped, events = [], small = false, bars = false, name, show: showValue = format, empty = "Mängust väljas" }) {
  const width = box.clientWidth;
  const endLabels = !small && width >= 640 && series.some((s) => s.label);
  const m = { top: events.length ? 24 : 8, right: endLabels ? 160 : 16, bottom: 24, left: 52 };
  const ticks = axisTicks(max, small ? 2 : 4);
  const top = ticks[ticks.length - 1];
  const [first, last] = turns;
  const pad = bars ? 16 : 0; // room for half a bar at both ends
  const plot = width - m.left - m.right - 2 * pad;
  const x = (t) => m.left + pad + ((t - first) / Math.max(last - first, 1)) * plot;
  const y = (v) => height - m.bottom - (v / top) * (height - m.top - m.bottom);

  const root = svg("svg", {
    viewBox: `0 0 ${width} ${height}`, height, tabindex: 0, role: "img",
    "aria-label": `${name}, käigud ${first}–${last}. Väärtuste lugemiseks kasuta nooleklahve.`,
  });

  for (const t of ticks) {
    root.append(
      svg("line", { x1: m.left, x2: width - m.right, y1: y(t), y2: y(t), stroke: "#D8C9AC" }),
      svg("text", { x: m.left - 8, y: y(t) + 4, "text-anchor": "end" }, format(t)),
    );
  }
  root.append(svg("text", { x: x(first), y: height - 4 }, `Käik ${first}`));
  if (last > first) root.append(svg("text", { x: x(last), y: height - 4, "text-anchor": "end" }, last));
  if (!small) {
    for (let t = Math.ceil((first + 1) / 10) * 10; t < last - 1; t += 10) {
      if (x(t) - x(first) > 60) root.append(svg("text", { x: x(t), y: height - 4, "text-anchor": "middle" }, t));
    }
  }

  events.forEach((e) => {
    const flip = x(e.turn) > width / 2;
    root.append(
      svg("line", { x1: x(e.turn), x2: x(e.turn), y1: 4, y2: height - m.bottom, stroke: "#6B5A48", "stroke-dasharray": "6 4" }),
      svg("text", { x: x(e.turn) + (flip ? -6 : 6), y: 14, "text-anchor": flip ? "end" : "start" }, e.text),
    );
  });

  const labels = [];
  for (const s of series) {
    if (!s.points.length) continue;
    if (bars) {
      const w = Math.max(1, Math.min(24, plot / Math.max(last - first, 1) - 2));
      const base = y(0);
      for (const p of s.points) {
        const r = Math.min(4, w / 2, base - y(p.value)); // rounded top, square foot
        root.append(svg("path", {
          d: `M${x(p.turn) - w / 2},${base}V${y(p.value) + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${base}Z`,
          fill: s.colour,
        }));
      }
      continue;
    }
    const path = s.points.map((p, i) => {
      if (!i) return `M${x(p.turn)},${y(p.value)}`;
      return stepped ? `H${x(p.turn)}V${y(p.value)}` : `L${x(p.turn)},${y(p.value)}`;
    }).join("");
    const end = s.points[s.points.length - 1];
    root.append(
      svg("path", { d: path, fill: "none", stroke: s.colour, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }),
      svg("circle", { cx: x(end.turn), cy: y(end.value), r: 4, fill: s.colour, stroke: "#FBF6EA", "stroke-width": 2 }),
    );
    if (endLabels && s.label) labels.push({ name: s.name, x: x(end.turn) + 10, y: y(end.value) + 4 });
  }
  labels.sort((a, b) => a.y - b.y).forEach((l, i) => {
    if (i) l.y = Math.max(l.y, labels[i - 1].y + 16);
  });
  const overflow = labels.length ? Math.max(0, labels[labels.length - 1].y - (height - m.bottom + 4)) : 0;
  labels.forEach((l) => root.append(svg("text", { x: l.x, y: l.y - overflow, style: "fill:#2B2118" }, l.name)));

  /* Hover and keyboard: snap to the nearest turn and list every series. */
  const cursor = svg("line", { y1: m.top, y2: height - m.bottom, stroke: "#6B5A48", visibility: "hidden" });
  root.append(cursor);
  const tip = el("div", { class: "tip" });
  tip.hidden = true;
  let current = last;

  function show(turn) {
    current = Math.min(last, Math.max(first, turn));
    cursor.setAttribute("x1", x(current));
    cursor.setAttribute("x2", x(current));
    cursor.setAttribute("visibility", "visible");
    const rows = series
      .map((s) => ({ s, p: s.points.find((p) => p.turn === current) }))
      .filter((r) => r.p)
      .sort((a, b) => b.p.value - a.p.value)
      .map(({ s, p }) => el("div", {}, key(s.colour), el("strong", {}, showValue(p.value)), small ? "" : ` ${s.name}`));
    tip.replaceChildren(el("div", { class: "note" }, `Käik ${current}`), ...(rows.length ? rows : [empty]));
    tip.hidden = false;
    const left = x(current) + 12;
    const fits = left + tip.offsetWidth <= width;
    tip.style.left = `${fits ? left : Math.max(0, x(current) - tip.offsetWidth - 12)}px`;
  }
  function hide() {
    cursor.setAttribute("visibility", "hidden");
    tip.hidden = true;
  }
  const point = (e) => {
    const px = e.clientX - root.getBoundingClientRect().left;
    show(Math.round(first + ((px - m.left - pad) / plot) * (last - first)));
  };
  root.addEventListener("pointermove", point);
  root.addEventListener("pointerdown", point);
  root.addEventListener("pointerleave", hide);
  root.addEventListener("focus", () => { if (root.matches(":focus-visible")) show(current); });
  root.addEventListener("blur", hide);
  root.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    show(current + move);
  });

  box.replaceChildren(root, tip);
}

/* ---------- page sections ---------- */

function renderTable(table, columns, rows) {
  // columns: [heading, isText]
  const cell = (tag, value, isText) => el(tag, isText ? { class: "text" } : {}, value);
  table.replaceChildren(
    el("thead", {}, el("tr", {}, ...columns.map(([h, text]) => cell("th", h, text)))),
    el("tbody", {}, ...rows.map((r) => el("tr", {}, ...r.map((v, i) => cell("td", v, columns[i][1]))))),
  );
}

function renderHeader() {
  $("title").textContent = game.name;
  const parts = [`Mäng ${game.id}`];
  if (game.last_turn) parts.push(`käik ${game.last_turn}`);
  if (game.dom_version) parts.push(`Dominions ${game.dom_version}`);
  if (game.mapfile) parts.push(game.mapfile);
  $("subtitle").textContent = parts.join(" · ");
}

function renderTiles() {
  const alive = game.nations.filter((n) => n.alive).length;
  const sides = isTeamGame() ? game.teams : game.nations;
  const leader = [...sides].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))[0];
  const thrones = game.nations.reduce((sum, n) => sum + (n.final?.thrones ?? 0), 0);
  const tile = (label, value, note) =>
    el("div", { class: "card tile" }, el("span", { class: "note" }, label), el("strong", {}, value), el("span", { class: "note" }, note));
  $("tiles").replaceChildren(
    tile("Käike", format(game.last_turn), game.ended_at || game.closed_at ? "mäng on läbi" : "seni mängitud"),
    tile("Rahvaid mängus", `${alive} / ${game.nations.length}`, `välja langenud: ${game.nations.length - alive}`),
    tile(isTeamGame() ? "Juhtiv meeskond" : "Juhtiv rahvas", leader.name, `ülenemispunkte: ${format(leader.final?.ascension_points)}`),
    tile("Hõivatud troone", `${thrones} / ${format(game.thrones_total)}`, "kõik rahvad kokku"),
  );
}

function mainTitle(stat, series) {
  const ends = series
    .filter((s) => s.points.length)
    .map((s) => ({ name: s.name, ...s.points[s.points.length - 1] }))
    .filter((p) => p.turn === game.last_turn)
    .sort((a, b) => b.value - a.value);
  const label = STATS[stat];
  if (ends.length < 2) return `${label} käikude kaupa`;
  if (ends[0].value === ends[1].value) return `${label}: käigul ${game.last_turn} viigis`;
  return `${label}: käigul ${game.last_turn} juhib ${ends[0].name}`;
}

function renderCharts() {
  const stat = $("stat").value;
  const series = mainSeries(stat);
  const allTurns = game.nations.flatMap((n) => n.scores.map((s) => s.turn));
  const turns = [Math.min(...allTurns), Math.max(...allTurns)];
  const maxOf = (list) => Math.max(0, ...list.flatMap((s) => s.points.map((p) => p.value)));
  const byTurn = new Map();
  for (const n of game.nations.filter((n) => !n.alive && n.last_turn != null)) {
    byTurn.set(n.last_turn, [...(byTurn.get(n.last_turn) || []), n.name]);
  }
  // Labels would collide with many eliminations, so then only the table reports them.
  const events = byTurn.size <= 2
    ? [...byTurn].map(([turn, names]) => ({ turn, text: `${names.join(", ")} väljas, käik ${turn}` }))
    : [];

  $("mainTitle").textContent = mainTitle(stat, series);
  const legend = isTeamGame() ? series : series.filter((s) => s.label);
  $("legend").replaceChildren(...legend.map((s) => el("span", {}, key(s.colour), s.name)));
  if (!isTeamGame() && series.length > 1) $("legend").append(el("span", {}, key(GREY), "Teised rahvad"));
  lineChart($("mainChart"), {
    series, turns, events, height: 320, max: maxOf(series), stepped: STEPPED.has(stat), name: `${STATS[stat]} käikude kaupa`,
  });

  const rows = [];
  for (let t = turns[0]; t <= turns[1]; t++) {
    rows.push([format(t), ...series.map((s) => format(s.points.find((p) => p.turn === t)?.value))]);
  }
  renderTable($("turnTable"), [["Käik"], ...series.map((s) => [s.name])], rows);

  const nations = [...game.nations].sort((a, b) => teamIndex(a) - teamIndex(b) || (a.rank ?? 99) - (b.rank ?? 99));
  const lines = nations.map((n) => ({ name: n.name, colour: nationColour(n), points: nationPoints(n, stat) }));
  $("nationsNote").textContent = `${STATS[stat]} käikude kaupa. Kõigil graafikutel on sama skaala.`;
  const boxes = nations.map((n) => {
    const chart = el("div", { class: "chart" });
    const team = isTeamGame() ? game.teams[teamIndex(n)]?.name : n.nickname;
    const note = [team, n.alive ? "" : `väljas pärast käiku ${n.last_turn}`].filter(Boolean).join(" · ");
    return { chart, card: el("div", { class: "card" }, el("h3", {}, n.name), el("p", { class: "note" }, note || "\u00a0"), chart) };
  });
  $("nations").replaceChildren(...boxes.map((b) => b.card)); // attach first: charts measure their box
  boxes.forEach((b, i) => lineChart(b.chart, {
    series: [lines[i]], turns, height: 130, max: maxOf(lines), stepped: STEPPED.has(stat), small: true, name: `${lines[i].name}: ${STATS[stat]}`,
  }));
}

function renderStandings() {
  const teams = isTeamGame();
  const players = game.nations.some((n) => n.nickname);
  const columns = [["Koht"], ["Rahvas", true]];
  if (teams) columns.push(["Meeskond", true]);
  if (players) columns.push(["Mängija", true]);
  columns.push(["Seis", true], ...Object.values(STATS).map((s) => [s]));
  const rows = [...game.nations].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).map((n) => {
    const row = [format(n.rank), n.name];
    if (teams) row.push(game.teams[teamIndex(n)]?.name ?? "–");
    if (players) row.push(n.nickname ?? "–");
    row.push(n.alive ? "Mängus" : `Väljas, käik ${n.last_turn}`, ...Object.keys(STATS).map((s) => format(n.final?.[s])));
    return row;
  });
  renderTable($("standings"), columns, rows);
}

/* ---------- players ---------- */

// Fixed steps, because times run from seconds to days: an even scale would hide the short turns.
const TIME_STEPS = [
  { below: 600, label: "Alla 10 min", colour: "#C3D5E6" },
  { below: 3600, label: "10 min kuni 1 t", colour: "#8FB2D3" },
  { below: 21600, label: "1–6 t", colour: "#5388BD" },
  { below: 86400, label: "6–24 t", colour: "#1F5C99" },
  { below: Infinity, label: "Üle 24 t", colour: "#0E3559" },
];
const timeColour = (seconds) => TIME_STEPS.find((s) => seconds < s.below).colour;

function median(values) {
  const v = [...values].sort((a, b) => a - b);
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

const average = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/* Rhythm distance: 1 - correlation of log times over the turns both players have.
   0 = slow and fast on the same turns, 1 = unrelated, 2 = opposite. */
function rhythmDistance(a, b) {
  const shared = [...a.byTurn.keys()].filter((t) => b.byTurn.has(t));
  if (shared.length < 5) return 1; // too few turns to compare
  const logs = (row) => {
    const v = shared.map((t) => Math.log(Math.max(1, row.byTurn.get(t))));
    const m = average(v);
    return v.map((x) => x - m);
  };
  const x = logs(a);
  const y = logs(b);
  const sum = (u, v) => u.reduce((s, p, i) => s + p * v[i], 0);
  const spread = Math.sqrt(sum(x, x) * sum(y, y));
  return spread ? 1 - sum(x, y) / spread : 1;
}

/* Average-linkage hierarchical clustering. Returns the root of the tree, or null when there is
   too little data. Each node has its rows in display order; joined nodes also have the
   distance at which their two children were joined. */
function clusterRows(rows) {
  let nodes = rows.filter((r) => r.byTurn.size >= 5).map((r) => ({ rows: [r], distance: 0 }));
  if (nodes.length < 3) return null;
  const known = new Map(nodes.map((a) => [a.rows[0], new Map(nodes.map((b) => [b.rows[0], rhythmDistance(a.rows[0], b.rows[0])]))]));
  const between = (a, b) => average(a.rows.flatMap((x) => b.rows.map((y) => known.get(x).get(y))));
  const pace = (node) => average(node.rows.map((r) => r.median));

  while (nodes.length > 1) {
    let pair = null;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const distance = between(nodes[i], nodes[j]);
        if (!pair || distance < pair.distance) pair = { distance, children: [nodes[i], nodes[j]] };
      }
    }
    // Either child may go on top without changing the tree, so the faster one does.
    const children = pair.children.sort((a, b) => pace(a) - pace(b));
    nodes = nodes.filter((n) => !children.includes(n));
    nodes.push({ children, distance: pair.distance, rows: children.flatMap((c) => c.rows) });
  }
  return nodes[0];
}

const ROW_PITCH = 34; // heatmap row height plus the gap between rows

function dendrogram(root) {
  const width = 80;
  const height = root.rows.length * ROW_PITCH - 2;
  const x = (distance) => width - (distance / (root.distance || 1)) * (width - 2);
  const picture = svg("svg", {
    viewBox: `0 0 ${width} ${height}`, height, role: "img",
    "aria-label": "Mängijate puu. Mida lähemal nimedele kaks mängijat ühinevad, seda sarnasem on nende rütm.",
  });
  // Draws a node and returns the height at which its parent should connect.
  const draw = (node) => {
    if (!node.children) return (root.rows.indexOf(node.rows[0]) + 0.5) * ROW_PITCH - 1;
    const [top, bottom] = node.children.map(draw);
    const [from, to] = node.children.map((c) => x(c.distance));
    picture.append(svg("path", { d: `M${from},${top}H${x(node.distance)}V${bottom}H${to}`, fill: "none", stroke: "#6B5A48", "stroke-width": 1.5 }));
    return (top + bottom) / 2;
  };
  draw(root);
  return picture;
}

function renderHeatmap() {
  const players = game.players || [];
  const times = (game.turn_durations || []).filter((t) => t.seconds != null);
  $("players").hidden = !players.length;
  if (!players.length) return;

  const byPace = players.map((p) => {
    const byTurn = new Map(times.filter((t) => t.nation === p.nation).map((t) => [t.turn, t.seconds]));
    return { ...p, byTurn, median: byTurn.size ? median([...byTurn.values()]) : null };
  }).sort((a, b) => (a.median ?? Infinity) - (b.median ?? Infinity));
  const root = clusterRows(byPace);
  $("orderControls").hidden = !root;
  const tree = $("order").value === "clusters" ? root : null;
  // Players with too few turns to compare go last, outside the tree.
  const rows = tree ? [...tree.rows, ...byPace.filter((r) => !tree.rows.includes(r))] : byPace;
  $("orderNote").textContent = tree
    ? "Puu ühendab mängijad, kes on enda tavalise tempoga võrreldes aeglased ja kiired samadel käikudel. Mida lähemal nimedele nad ühinevad, seda sarnasemad nad on. Värvid näitavad tegelikku aega."
    : "";

  const turns = [];
  if (times.length) {
    const all = times.map((t) => t.turn);
    for (let t = Math.min(...all); t <= Math.max(...all); t++) turns.push(t);
  }

  const swatch = (label, colour) => {
    const box = el("span", { class: colour ? "swatch" : "swatch empty" });
    if (colour) box.style.background = colour;
    return el("span", {}, box, label);
  };
  $("heatLegend").replaceChildren(...TIME_STEPS.map((s) => swatch(s.label, s.colour)), swatch("Aega pole kirjas"));

  const tip = el("div", { class: "tip" });
  tip.hidden = true;
  const grid = []; // cells by row, for the arrow keys
  const body = rows.map((row, r) => {
    const button = el("button", { type: "button", "aria-pressed": String(player === row.nickname), title: `${row.nickname} (${row.nation})` }, row.nickname);
    button.addEventListener("click", () => choosePlayer(player === row.nickname ? null : row.nickname, button));
    grid[r] = turns.map((turn, c) => {
      const seconds = row.byTurn.get(turn);
      const text = seconds == null ? "Aega pole kirjas" : duration(seconds);
      const cell = el("td", { class: seconds == null ? "cell empty" : "cell", tabindex: r || c ? -1 : 0 }, el("span", { class: "hidden-text" }, text));
      if (seconds != null) cell.style.background = timeColour(seconds);
      const show = () => {
        tip.replaceChildren(el("strong", {}, text), el("div", {}, `${row.nickname} (${row.nation})`), el("div", { class: "note" }, `Käik ${turn}`));
        tip.hidden = false;
        const box = $("heatmap").getBoundingClientRect();
        const at = cell.getBoundingClientRect();
        const right = at.right - box.left + 8;
        tip.style.left = `${right + tip.offsetWidth <= box.width ? right : Math.max(0, at.left - box.left - tip.offsetWidth - 8)}px`;
        tip.style.top = `${at.top - box.top}px`;
      };
      cell.addEventListener("pointerenter", show);
      cell.addEventListener("focus", show);
      cell.addEventListener("blur", () => { tip.hidden = true; });
      cell.addEventListener("keydown", (e) => {
        const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key] || [];
        if (dr == null) return;
        e.preventDefault();
        const next = grid[r + dr]?.[c + dc];
        if (!next) return;
        cell.tabIndex = -1;
        next.tabIndex = 0;
        next.focus();
      });
      return cell;
    });
    return el("tr", {}, el("th", { class: "who", scope: "row" }, button), ...grid[r], el("td", { class: "median" }, duration(row.median)));
  });

  const last = turns[turns.length - 1];
  if (tree) body[0].prepend(el("td", { class: "tree", rowspan: tree.rows.length }, dendrogram(tree)));
  for (const tr of tree ? body.slice(tree.rows.length) : []) tr.prepend(el("td"));
  const table = el("table", { class: "heat" },
    el("thead", {}, el("tr", {},
      ...(tree ? [el("td", { class: "tree" })] : []),
      el("th", { class: "who" }, "Käik"),
      ...turns.map((t) => el("th", { scope: "col" }, t === turns[0] || t === last || t % 5 === 0 ? String(t) : "")),
      el("th", { class: "median" }, "Mediaan"),
    )),
    el("tbody", {}, ...body),
  );
  table.style.minWidth = `${(tree ? 280 : 192) + turns.length * 22}px`;
  if (turns.length < 20) table.style.width = "auto"; // few turns: keep cells small, not stretched
  const scroll = el("div", { class: "scroll" }, table);
  scroll.addEventListener("scroll", () => { tip.hidden = true; });
  table.addEventListener("pointerleave", () => { tip.hidden = true; });
  $("heatmap").replaceChildren(scroll, tip);
}

async function choosePlayer(nickname, button) {
  player = nickname;
  for (const b of $("heatmap").querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === button && nickname != null));
  if (!nickname) return $("player").replaceChildren();
  const gameId = game.id;
  const stillWanted = () => player === nickname && game.id === gameId;
  if (!playerCache.has(nickname)) $("player").replaceChildren(el("p", { class: "card" }, `Laadin mängija ${nickname} andmeid…`));
  try {
    if (!playerCache.has(nickname)) playerCache.set(nickname, await getJSON(`/player/${encodeURIComponent(nickname)}`));
    if (stillWanted()) renderPlayer();
  } catch (err) {
    if (stillWanted()) $("player").replaceChildren(el("p", { class: "card" }, `Mängija ${nickname} andmeid ei õnnestunud laadida. ${err.message}`));
  }
}

function renderPlayer() {
  // The endpoint returns all of the player's games; only the one on screen is shown.
  const entry = playerCache.get(player)?.games.find((g) => g.game.id === game.id);
  const times = (entry?.turn_durations || []).filter((t) => t.seconds != null);
  if (!times.length) {
    $("player").replaceChildren(el("p", { class: "card" }, `API-s pole mängija ${player} käikude aegu selle mängu kohta.`));
    return;
  }
  const tile = (label, value) => el("div", { class: "card tile" }, el("span", { class: "note" }, label), el("strong", {}, value));
  const tiles = el("div", { class: "tiles" },
    tile("Mõõdetud käike", format(entry.timed_turns)),
    tile("Tavaline käik (mediaan)", duration(entry.median_turn_seconds)),
    tile("Kiireim käik", duration(entry.fastest_turn_seconds)),
    tile("Aeglaseim käik", duration(entry.slowest_turn_seconds)),
  );

  const longest = Math.max(...times.map((t) => t.seconds));
  const [unit, size] = longest >= 7200 ? ["tundides", 3600] : longest >= 120 ? ["minutites", 60] : ["sekundites", 1];
  const nation = game.nations.find((n) => n.name === entry.nation);
  const chart = el("div", { class: "chart" });
  const table = el("table");
  renderTable(table, [["Käik"], ["Kulunud aeg"], ["Mängitud"]], times.map((t) => [
    format(t.turn), duration(t.seconds), t.played_at ? new Date(t.played_at).toLocaleString("et-EE", { dateStyle: "medium", timeStyle: "short" }) : "–",
  ]));
  $("player").replaceChildren(tiles, el("div", { class: "card" },
    el("h3", {}, `${player}, ${entry.nation}: käikudele kulunud aeg`),
    el("p", { class: "note" }, `Aeg ${unit}, käigu algusest kuni selle mängimiseni.`),
    chart,
    el("details", {}, el("summary", {}, "Näita väärtusi käikude kaupa"), el("div", { class: "scroll tall" }, table)),
  ));
  const turns = times.map((t) => t.turn);
  lineChart(chart, { // attached first: charts measure their box
    series: [{ name: player, colour: nation ? nationColour(nation) : TEAM_COLOURS[0], points: times.map((t) => ({ turn: t.turn, value: t.seconds / size })) }],
    turns: [Math.min(...turns), Math.max(...turns)], height: 240, max: longest / size, bars: true,
    name: `${player}: käikudele kulunud aeg ${unit}`, show: (v) => duration(v * size), empty: "Aega pole kirjas",
  });
}

/* ---------- loading ---------- */

async function loadGame(id) {
  const mine = ++request;
  $("content").classList.add("loading");
  try {
    const data = await getJSON(`/game/${encodeURIComponent(id)}`);
    if (mine !== request) return;
    game = { ...data, nations: (data.nations || []).filter((n) => n.scores?.length), teams: data.teams || [] };
    // The API names teams in English: "Team Ubar".
    game.teams = game.teams.map((t) => ({ ...t, name: t.name.replace(/^Team /, "Meeskond ") }));
    history.replaceState(null, "", `#${game.id}`);
    player = null;
    $("player").replaceChildren();
    renderHeader();
    renderHeatmap();

    const hasScores = game.nations.length > 0;
    $("content").hidden = !hasScores;
    $("statLabel").hidden = !hasScores;
    $("highlightLabel").hidden = !hasScores || isTeamGame() || game.nations.length < 2;
    if (!hasScores) {
      showMessage(`Selle mängu kohta pole API-s veel tulemusi.${game.players?.length ? " Mängijate käikude ajad on allpool." : ""}`);
      return;
    }
    showMessage("");
    const ranked = [...game.nations].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
    $("highlight").replaceChildren(...ranked.map((n) => el("option", { value: n.id }, n.name)));
    renderTiles();
    renderCharts();
    renderStandings();
  } catch (err) {
    if (mine !== request) return;
    $("content").hidden = true;
    $("players").hidden = true;
    showMessage(`Mängu ei õnnestunud laadida. ${err.message}`);
  } finally {
    if (mine === request) $("content").classList.remove("loading");
  }
}

async function start() {
  $("stat").replaceChildren(...Object.entries(STATS).map(([k, label]) => el("option", { value: k }, label)));
  $("stat").addEventListener("change", renderCharts);
  $("highlight").addEventListener("change", renderCharts);
  $("order").addEventListener("change", renderHeatmap);
  $("game").addEventListener("change", (e) => loadGame(e.target.value));

  let lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    if (game?.nations.length) renderCharts();
    if (playerCache.has(player)) renderPlayer();
  });

  try {
    const { games } = await getJSON("/game");
    // "visible" marks games with scores. Games with players have turn times. The rest have nothing to show.
    const sorted = games
      .filter((g) => g.visible || g.players?.length)
      .sort((a, b) => b.visible - a.visible || (b.last_turn ?? 0) - (a.last_turn ?? 0));
    if (!sorted.length) return showMessage("Ühegi mängu kohta pole veel andmeid.");
    $("game").replaceChildren(...sorted.map((g) => {
      const turns = g.last_turn ? `, käike: ${g.last_turn}` : "";
      return el("option", { value: g.id }, `#${g.id} ${g.name}${turns}`);
    }));
    const wanted = location.hash.slice(1);
    $("game").value = sorted.some((g) => String(g.id) === wanted) ? wanted : sorted[0].id;
    await loadGame($("game").value);
  } catch (err) {
    showMessage(`Mänge ei õnnestunud laadida. ${err.message}`);
  }
}

start();
