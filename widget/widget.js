const M = Modifier, { Normal, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
const K = { ground: ColorProvider("#EEF2F7", "#14171D"), ink: ColorProvider("#141821", "#E8ECF3"), soft: ColorProvider("#4A5263", "#AEB6C4"), muted: ColorProvider("#5E6676", "#959DAB"), box: ColorProvider("#DCE3EE", "#1F242D"), accent: ColorProvider("#2F5BD3", "#8FB0FF"), onAccent: ColorProvider("#FFFFFF", "#14171D"), track: ColorProvider("#C9D2E0", "#343B48") };
const TOOL = "notion-query-data-sources";
// TASKS: the view "Widget (semana)", the tasks whose Data planeada is within a week before or after today, by date.
const CADS = "view://41fa6117-4568-819a-871a-000cab21e185", TASKS = "view://43da6117-4568-8107-b0fd-000c83c68c0a";
const WD = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"], MON = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const RANK = { "Feito": 0, "Em curso": 1, "Por fazer": 2, "Anulada": 3 };
const EVERY = 30, LATE = (EVERY - 1) * 60000, DAY = 86400000;
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const well = (K, m, ...kids) => Column(m.background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), ...kids);
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const str = v => (typeof v === "string" ? v : "");
const seen = r => { if (!r.text) return r.data; try { return JSON.parse(r.text); } catch { return JSON.parse("[" + r.text.replace(/}\n{/g, "},{") + "]"); } };
const pageOf = r => { const d = seen(r); if (!d || typeof d !== "object" || !Array.isArray(d.results)) throw new Error("A vista do Notion deu outra forma"); return d; };
const idOf = v => (str(v).replace(/-/g, "").match(/[0-9a-f]{32}/i) || [""])[0].toLowerCase();
const rel = v => { if (Array.isArray(v)) return v; try { const a = JSON.parse(str(v) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } };
const link = id => (/^[0-9a-f]{32}$/.test(id) ? openUrl("https://app.notion.com/p/" + id) : null);
const ask = data => connector.call(TOOL, { data });
const stateColor = st => (st === "Em curso" ? K.accent : st === "Por fazer" ? K.ink : st === "Feito" ? K.soft : K.muted);
// Dates: "YYYY-MM-DD" strings, compared as text. The week runs from Monday to Sunday, in the phone's time zone.
const dateOf = t => { const d = (str(t["date:Data planeada:start"]) || str(t["Data planeada"])).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ""; };
const utcOf = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const wd = d => (new Date(utcOf(d)).getUTCDay() + 6) % 7;
const week = ctx => {
  const p = {};
  for (const x of new Intl.DateTimeFormat("en-CA", { timeZone: ctx.timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ctx.now))) p[x.type] = x.value;
  const today = p.year + "-" + p.month + "-" + p.day, mon = utcOf(today) - wd(today) * DAY, sun = mon + 6 * DAY, a = new Date(mon), b = new Date(sun);
  const ma = MON[a.getUTCMonth()], mb = MON[b.getUTCMonth()];
  const name = "Semana " + a.getUTCDate() + (ma === mb ? "–" : " " + ma + " – ") + b.getUTCDate() + " " + mb;
  return { today, mon: iso(mon), sun: iso(sun), name, left: Math.max(60000, ((24 - +p.hour) * 3600 - +p.minute * 60 - +p.second) * 1000) };
};

widget = {
  initialState: { rows: null, more: false, at: 0 }, refreshMinutes: EVERY,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    const names = {}, start = Date.now();
    for (const c of pageOf(await ask({ mode: "view", view_url: CADS, page_size: 100, filter_properties: ["Cadeira"] })).results) if (c) names[idOf(c.url)] = str(c.Cadeira).trim();
    const rows = []; let cursor = null;
    for (let p = 0; p < 4; p++) {
      if (p && Date.now() - start > 10000) break;
      const d = pageOf(await ask({ mode: "view", view_url: TASKS, page_size: 100, filter_properties: ["Tarefa", "Estado", "Cadeira", "Data planeada"], ...(cursor ? { start_cursor: cursor } : {}) }));
      for (const t of d.results) { const day = t ? dateOf(t) : ""; if (day) rows.push({ id: idOf(t.url), title: str(t.Tarefa).trim() || "Sem título", cad: names[idOf(rel(t.Cadeira)[0])] || "", state: str(t.Estado) || "Por fazer", d: day }); }
      cursor = d.has_more && typeof d.next_cursor === "string" ? d.next_cursor : null;
      if (!cursor) break;
    }
    rows.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    Object.assign(ctx.state, { rows: rows.slice(0, 90), more: !!cursor, at: ctx.now });
  },
  // A new day moves the mark "Hoje", and a Monday starts the next week.
  timeline(ctx) {
    const w = week(ctx), out = [], old = ctx.state.at + LATE + 1000;
    for (let i = 0; i < 7; i++) out.push({ at: ctx.now + w.left + i * DAY + 60000, state: {} });
    if (ctx.loadError && ctx.state.at && old > ctx.now) out.push({ at: old, state: {} });
    return out.sort((a, b) => a.at - b.at);
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), s = ctx.state, size = ctx.size, small = size === "small", wide = size === "wide", large = size === "large", thin = W < 200;
    const failed = !!ctx.loadError && ctx.now - s.at > LATE, w = week(ctx), all = Array.isArray(s.rows) ? s.rows : null;
    const tasks = (all || []).filter(t => t.d >= w.mon && t.d <= w.sun), live = tasks.filter(t => t.state !== "Anulada");
    const done = live.filter(t => t.state === "Feito").length, going = live.filter(t => t.state === "Em curso").length;
    const value = done + "/" + live.length + (s.more ? "+" : "");
    const again = disc("arrowClockwise", "Atualizar", action("refresh"), K.track, K.ink, M, 32);
    const ground = kids => Surface({ color: K.ground, contentColor: K.ink }, kids);
    // The shape: 1 dot for each task of the week, done ones first in the accent, those under way half, the rest in the track.
    const dots = (most, cell) => { const order = [...live].sort((a, b) => RANK[a.state] - RANK[b.state]), cols = Math.max(1, Math.min(order.length, 10, Math.floor(most / cell)));
      return Dots(M.width(cols * cell).semantics({ contentDescription: done + " de " + live.length + " feitas, " + going + " em curso" }), { data: order.map(t => (t.state === "Feito" ? 1 : t.state === "Em curso" ? 0.45 : 0)), columns: cols, gap: 0.3, shape: "circle", color: K.accent, empty: K.track }); };
    if (!tasks.length) {
      const [big, note] = failed ? ["Sem ligação", "Tenta atualizar"] : !all || !s.at ? ["A ler o Notion", "Planeamento de estudo"] : ["Sem tarefas planeadas", "Nada com data nesta semana"];
      if (H < 160) return ground(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { horizontalArrangement: Arrangement.spacedBy(12), verticalAlignment: middle },
        well(K, M.weight(1).fillMaxHeight(), { verticalArrangement: Arrangement.Center }, say(big, 15, SemiBold, K.ink, M, { maxLines: 2 })), again));
      const head = Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(8), verticalAlignment: middle }, say(thin ? "Semana" : w.name, 15, SemiBold, K.ink, M.weight(1)), again);
      const body = well(K, M.fillMaxWidth().weight(1), { verticalArrangement: Arrangement.spacedBy(6, middle), horizontalAlignment: Alignment.CenterHorizontally },
        H >= 280 ? Icon("calendar", M.size(28), { tint: K.accent }) : null, say(big, thin ? 13 : 15, SemiBold, K.ink, M, { maxLines: 3, textAlign: TextAlign.Center }), small ? null : say(note, 13, Normal, K.soft, M, { maxLines: 3, textAlign: TextAlign.Center }));
      return ground(Column(M.fillMaxSize().padding(E), { verticalArrangement: Arrangement.spacedBy(12) }, head, body));
    }
    // A row, of the same height for all: the task in a set number of lines, then the day, the cadeira and the state.
    // Each text in a Text of its own. Where narrow, the cadeira goes first, then the day.
    const fs = ctx.fontScale, line = size => size * 1.17 * fs, cw = W - 2 * E;
    const full = cw * 0.92 >= (34 + 8 + 46 + 8 + 66) * fs, short = cw * 0.92 >= (34 + 8 + 66) * fs, titleLines = wide ? 1 : 2, fixed = cw < 220;
    const rowH = line(13) * (titleLines + 1) + 4, pitch = rowH + 16;
    const ink = t => (t.state === "Feito" || t.state === "Anulada" ? K.soft : K.ink);
    const stateText = t => say(t.state, 13, t.state === "Em curso" ? SemiBold : Normal, stateColor(t.state));
    const dayText = t => (t.d === w.today ? say("Hoje", 13, SemiBold, K.accent) : say(WD[wd(t.d)], 13, Normal, K.soft));
    let k = 1;
    const row = (i, t) => Column(M.fillMaxWidth().fillParentMaxHeight(1 / k).clickable(link(t.id)), { verticalArrangement: Arrangement.spacedBy(4, middle) },
      say(t.title, 13, SemiBold, ink(t), M, { maxLines: titleLines, minLines: fixed ? titleLines : 1 }),
      short ? Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, dayText(t), full && t.cad ? say(t.cad, 13, Normal, K.soft) : null, stateText(t)) : stateText(t));
    const rowsIn = room => Math.min(tasks.length, Math.max(1, Math.floor((room - 4) / pitch)));
    const list = m => LazyColumn(m, itemsIndexed(tasks, { key: (i, t) => t.id + i }, row));
    // The dots: a grid with cells of a set size, so their height is known.
    const dotRows = (most, cell) => Math.ceil(live.length / Math.max(1, Math.min(live.length, 10, Math.floor(most / cell)))) * cell;
    if (wide) {
      const dotRoom = cw - 32 - 12 * 2 - 10 * 0.62 * 20 * fs, head = Row(M.fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) },
        say(value + " feitas", 20, Bold, K.ink, M, { fontFeatureSettings: "tnum" }), Box(M.weight(1), dots(dotRoom, 14)), again);
      if (H < 160) return ground(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: middle }, head));
      const headH = Math.max(32, line(20), dotRows(dotRoom, 14));
      k = rowsIn(H - 2 * E - headH - 8);
      return ground(Column(M.fillMaxSize().padding(E), { verticalArrangement: Arrangement.spacedBy(8) }, head, list(M.fillMaxWidth().weight(1))));
    }
    if (small) {
      const big = W < 150 ? 17 : 20;
      k = rowsIn(H - 2 * E - line(big) - dotRows(cw, 18) - 20);
      return ground(Column(M.fillMaxSize().padding(E), { verticalArrangement: Arrangement.spacedBy(10) },
        say(value + " feitas", big, Bold, K.ink, M, { fontFeatureSettings: "tnum" }), dots(cw, 18), list(M.fillMaxWidth().weight(1))));
    }
    const counts = large && H >= 480 ? Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(8) }, [["Por fazer", live.length - done - going], ["Em curso", going], ["Feitas", done]].map(([n, c]) =>
      Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, say(c, 15, SemiBold, K.ink, M, { fontFeatureSettings: "tnum" }), say(n, 13, Normal, K.soft)))) : null;
    // The week's name heads the widget where it has room; a thin tall cell starts with the hero, Refresh beside it.
    const named = !thin, cell = large ? 22 : 18;
    const hero = m => (large ? say(value + " feitas", 34, Bold, K.ink, m, { fontFeatureSettings: "tnum" })
      : Column(m, { verticalArrangement: Arrangement.spacedBy(4) }, say(value, 28, Bold, K.ink, M, { fontFeatureSettings: "tnum" }), say("feitas", 15, Normal, K.soft)));
    const heroH = large ? line(34) : line(28) + 4 + line(15);
    const top = Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(8), verticalAlignment: Alignment.Top }, named ? say(w.name, 15, Normal, K.soft, M.weight(1), { maxLines: 2 }) : hero(M.weight(1)), again);
    const topH = named ? Math.max(32, 15 * 1.3 * 2 * fs) : Math.max(32, heroH);
    const used = topH + (named ? heroH + 10 : 0) + dotRows(cw, cell) + 10 + (counts ? line(15) + 4 + line(13) + 10 : 0) + 10;
    k = rowsIn(H - 2 * E - used);
    return ground(Column(M.fillMaxSize().padding(E), { verticalArrangement: Arrangement.spacedBy(10) },
      top, named ? hero(M) : null, dots(cw, cell), counts, list(M.fillMaxWidth().weight(1))));
  },
};
