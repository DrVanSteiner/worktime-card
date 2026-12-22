/* Worktime Card: Arbeitszeiten in Home Assistant anzeigen und bearbeiten */
const VERSION = '0.5.0';

const DEFAULTS = {
  title: 'Arbeitszeit',
  calendar: 'calendar.arbeitszeit',
  balance_entity: 'sensor.arbeitszeit_tagessaldo',
  target_entity: 'sensor.arbeitszeit_soll_monat',
  today_entity: 'sensor.arbeitszeit_tagesverlauf',
  today_total_entity: 'sensor.arbeitszeit_auswertung',
  today_balance_entity: 'sensor.arbeitszeit_saldo_heute',
  running_start_entity: 'input_datetime.arbeitsblock_beginn',
  workday_calendar: 'calendar.workday_sensor_kalender',
  absence_calendars: [],
  absence_match: ['urlaub'],
  sick_title: 'Krank',
  free_days: [],
  locations: {
    Homeoffice: 'mdi:home-account',
    Büro: 'mdi:office-building',
  },
};

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MIN_BREAK_MS = 15 * 60000;

const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (s) => new Date(`${s}T00:00:00`);
const clock = (d) => `${d.getHours()}:${pad(d.getMinutes())}`;
const inputTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const duration = (min) => `${Math.floor(min / 60)}:${pad(min % 60)}`;
const signed = (min) => `${min > 0 ? '+' : min < 0 ? '−' : ''}${duration(Math.abs(min))}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));

function isoWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

/** Bruttozeit und genommene Pausen eines Tages, Überschneidungen zählen nur einmal. */
function summarize(blocks) {
  let gross = 0;
  const breaks = [];
  let until = null;
  for (const b of [...blocks].sort((x, y) => x.start - y.start)) {
    if (until !== null && b.start - until >= MIN_BREAK_MS) breaks.push({ from: new Date(until), to: b.start });
    gross += Math.max(0, b.end - Math.max(b.start, until ?? b.start));
    until = Math.max(until ?? 0, b.end);
  }
  return { gross: Math.round(gross / 60000), breaks };
}

/**
 * Fasst aufeinanderfolgende Blöcke am selben Ort zu einem Eintrag zusammen.
 * Die Lücken dazwischen sind die Pausen dieses Eintrags.
 */
function toEntries(blocks) {
  const entries = [];
  for (const b of blocks) {
    const last = entries.at(-1);
    if (last && last.location === b.location && b.start >= last.end) {
      if (inputTime(b.start) !== inputTime(last.end)) last.breaks.push({ from: last.end, to: b.start });
      last.end = b.end;
      last.running = b.running;
      last.blocks.push(b);
    } else {
      entries.push({ location: b.location, start: b.start, end: b.end, running: b.running, breaks: [], blocks: [b] });
    }
  }
  return entries;
}

/* ---------- Excel-Export ---------- */

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(bytes) {
  let c = -1;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

/** Packt Textdateien unkomprimiert in ein ZIP-Archiv, mehr braucht das Format .xlsx nicht. */
function zip(files) {
  const encoder = new TextEncoder();
  const parts = [];
  const directory = [];
  let offset = 0;
  const record = (size, fields) => {
    const view = new DataView(new ArrayBuffer(size));
    for (const [pos, bytes, value] of fields) view[bytes === 4 ? 'setUint32' : 'setUint16'](pos, value, true);
    return new Uint8Array(view.buffer);
  };
  for (const [path, text] of Object.entries(files)) {
    const name = encoder.encode(path);
    const data = encoder.encode(text);
    const crc = crc32(data);
    // Version, UTF-8-Namen, keine Kompression, festes Datum 1.1.1980, Prüfsumme und Größen.
    const common = (at) => [[at, 2, 20], [at + 2, 2, 0x800], [at + 8, 2, 0x21], [at + 10, 4, crc],
      [at + 14, 4, data.length], [at + 18, 4, data.length], [at + 22, 2, name.length]];
    parts.push(record(30, [[0, 4, 0x04034b50], ...common(4)]), name, data);
    directory.push(record(46, [[0, 4, 0x02014b50], [4, 2, 20], ...common(6), [42, 4, offset]]), name);
    offset += 30 + name.length + data.length;
  }
  const size = directory.reduce((sum, part) => sum + part.length, 0);
  const count = Object.keys(files).length;
  const end = record(22, [[0, 4, 0x06054b50], [8, 2, count], [10, 2, count], [12, 4, size], [16, 4, offset]]);
  return new Blob([...parts, ...directory, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// Reihenfolge der Zellformate in styles.xml
const CELL = { text: 0, head: 1, date: 2, time: 3, hours: 4, saldo: 5, sumText: 6, sumHours: 7, sumSaldo: 8, headText: 9, number: 10 };

const XLSX_COLUMNS = [
  ['KW', 8], ['Tag', 8], ['Datum', 12], ['Beginn', 9], ['Ende', 9], ['Pausen', 24], ['Pause genommen', 16],
  ['Pause abgezogen', 16], ['Arbeitszeit', 12], ['Soll', 9], ['Plus/Minus', 12], ['Arbeitsort', 24], ['Bemerkung', 26],
];

const XLSX_TEXT_COLUMNS = ['Pausen', 'Arbeitsort', 'Bemerkung'];

/** Baut die Arbeitsmappe aus Zeilen von Zellen [Wert, Format, Formel]. */
function workbook(sheetName, rows) {
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg = 'http://schemas.openxmlformats.org/package/2006';
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const cell = (value, column, row) => {
    if (!value) return '';
    const [content, style, formula] = value;
    const ref = `${String.fromCharCode(65 + column)}${row + 1}`;
    if (typeof content === 'number') return `<c r="${ref}" s="${style}">${formula ? `<f>${formula}</f>` : ''}<v>${content}</v></c>`;
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(content.replace(/[\u0000-\u001f]/g, ' '))}</t></is></c>`;
  };
  const xf = (format, font = 0, fill = 0, border = 0, align = '') => `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${align ? ` applyAlignment="1"><alignment ${align}/></xf>` : '/>'}`;
  const center = 'horizontal="center"';
  return zip({
    '[Content_Types].xml': `${xml}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/></Types>`,
    '_rels/.rels': `${xml}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    // Nur mit dem Datumssystem 1904 zeigt Excel negative Zeiten an.
    'xl/workbook.xml': `${xml}<workbook xmlns="${main}" xmlns:r="${office}"><workbookPr date1904="1"/><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${xml}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${office}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${xml}<styleSheet xmlns="${main}"><numFmts count="4"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="hh:mm"/><numFmt numFmtId="166" formatCode="[h]:mm"/><numFmt numFmtId="167" formatCode="&quot;+&quot;[h]:mm;&quot;-&quot;[h]:mm;[h]:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF4"/></patternFill></fill></fills><borders count="2"><border/><border><left/><right/><top style="thin"><color auto="1"/></top><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="11">${[
      xf(0), xf(0, 1, 2, 0, center), xf(164, 0, 0, 0, center), xf(165, 0, 0, 0, center), xf(166, 0, 0, 0, center), xf(167, 0, 0, 0, center),
      xf(0, 1, 0, 1), xf(166, 1, 0, 1, center), xf(167, 1, 0, 1, center), xf(0, 1, 2), xf(0, 0, 0, 0, center),
    ].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${xml}<worksheet xmlns="${main}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${
      XLSX_COLUMNS.map(([, width], i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols><sheetData>${
      rows.map((row, r) => `<row r="${r + 1}">${row.map((value, c) => cell(value, c, r)).join('')}</row>`).join('')
    }</sheetData><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`,
  });
}

class WorktimeCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    const now = new Date();
    this._month = new Date(now.getFullYear(), now.getMonth(), 1);
    this._data = null;
    this._request = 0;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card><div id="main"></div></ha-card><dialog></dialog>`;
    this._main = this.shadowRoot.querySelector('#main');
    this._dialog = this.shadowRoot.querySelector('dialog');
    this._main.addEventListener('click', (e) => this._onClick(e));
    this._main.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.day')) {
        e.preventDefault();
        this._openEditor(e.target.dataset.day);
      }
    });
    this._dialog.addEventListener('click', (e) => this._onDialogClick(e));
    this._dialog.addEventListener('change', (e) => {
      if (e.target.id === 'date') this._openEditor(e.target.value, true, 'work');
    });
  }

  setConfig(config) {
    this._config = { ...DEFAULTS, ...config };
    if (!Object.keys(this._config.locations || {}).length) {
      throw new Error('„locations“ muss mindestens einen Arbeitsort enthalten.');
    }
    if (this._hass) this._load();
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    this.toggleAttribute('dark', !!hass.themes?.darkMode);
    if (!this._config) return;
    const c = this._config;
    if (!old) {
      this._load();
      return;
    }
    const changed = (id) => old.states[id] !== hass.states[id];
    // Ein beendeter oder korrigierter Block ändert den Tagessaldo, dann neu laden.
    if (changed(c.balance_entity) || changed(c.calendar)) this._load();
    else if ([c.target_entity, c.today_entity, c.today_total_entity, c.today_balance_entity].some(changed)) this._render();
  }

  getCardSize() {
    return 10;
  }

  getGridOptions() {
    return { columns: 'full', min_columns: 9 };
  }

  static getStubConfig() {
    return { calendar: DEFAULTS.calendar };
  }

  async _events(entity, start, end) {
    if (!entity || !this._hass.states[entity]) return null;
    const query = `start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`;
    return this._hass.callApi('GET', `calendars/${entity}?${query}`);
  }

  async _load() {
    const request = ++this._request;
    const c = this._config;
    const [start, end] = this._range();
    try {
      const [work, workdays, ...absences] = await Promise.all([
        this._events(c.calendar, start, end),
        this._events(c.workday_calendar, start, end),
        ...c.absence_calendars.map((id) => this._events(id, start, end)),
      ]);
      if (request !== this._request) return;
      if (!work) throw new Error(`${c.calendar} wurde nicht gefunden.`);
      const blocks = work
        .filter((e) => e.start.dateTime)
        .map((e) => ({
          uid: e.uid,
          location: e.summary,
          description: e.description,
          start: new Date(e.start.dateTime),
          end: new Date(e.end.dateTime),
        }));
      const absent = absences
        .flatMap((list) => list || [])
        .filter((e) => c.absence_match.every((w) => (e.summary || '').toLowerCase().includes(w.toLowerCase())))
        .map((e) => this._span(e));
      const sick = work.filter((e) => this._isSick(e)).map((e) => this._span(e));
      const workdaySet = workdays && new Set(workdays.map((e) => (e.start.date || e.start.dateTime).slice(0, 10)));
      this._data = { blocks, absent, sick, workdays: workdaySet };
      this._error = null;
    } catch (err) {
      if (request !== this._request) return;
      this._error = err.message || 'Der Kalender konnte nicht geladen werden.';
    }
    this._render();
  }

  /** Krankheit steht als ganztägiger Eintrag im Arbeitszeitkalender. */
  _isSick(event) {
    return !!event.start.date && (event.summary || '').toLowerCase().includes(this._config.sick_title.toLowerCase());
  }

  _span(event) {
    return {
      uid: event.uid,
      description: event.description,
      from: event.start.date || event.start.dateTime.slice(0, 10),
      // Das Ende ganztägiger Einträge ist der Folgetag.
      to: event.end.date ? isoDay(addDays(parseDay(event.end.date), -1)) : event.end.dateTime.slice(0, 10),
    };
  }

  /** Grund für einen Tag ohne Soll. Feiertage und freie Tage verbrauchen keinen Urlaub. */
  _offReason(day) {
    const { absent, sick, workdays } = this._data;
    const covers = (list) => list.some((a) => a.from <= day && day <= a.to);
    const weekend = parseDay(day).getDay() % 6 === 0;
    if (!weekend && this._config.free_days.includes(day.slice(5))) return 'Frei';
    if (!weekend && workdays && !workdays.has(day)) return 'Feiertag';
    if (covers(sick)) return 'Krank';
    if (!weekend && covers(absent)) return 'Urlaub';
    return null;
  }

  _todayBlocks(today) {
    const list = this._hass.states[this._config.today_entity]?.attributes?.bloecke || [];
    return list
      .filter((b) => b.bis === null && isoDay(new Date(b.von * 1000)) === today)
      .map((b) => ({ location: b.ort, start: new Date(b.von * 1000), end: new Date(), running: true }));
  }

  /** Angezeigt werden ganze Wochen, auch wenn sie in den Nachbarmonat reichen. */
  _range() {
    const m = this._month;
    return [monday(m), addDays(monday(new Date(m.getFullYear(), m.getMonth() + 1, 0)), 7)];
  }

  /** Alle anzuzeigenden Tage, neuester zuerst. */
  _days() {
    const { states } = this._hass;
    const c = this._config;
    const today = isoDay(new Date());
    const balance = new Map((states[c.balance_entity]?.attributes?.tage || []).map((t) => [t[0], t]));
    const targets = new Set(states[c.target_entity]?.attributes?.solltage || []);
    const first = [...targets, ...balance.keys()].sort()[0] || today;
    const [start, end] = this._range();
    const days = [];
    for (let d = start; d < end; d = addDays(d, 1)) {
      const day = isoDay(d);
      const reason = this._offReason(day);
      if (day > today && !reason) continue;
      const blocks = this._data.blocks.filter((b) => isoDay(b.start) === day);
      if (day === today) blocks.push(...this._todayBlocks(today));
      blocks.sort((a, b) => a.start - b.start);
      const weekend = d.getDay() % 6 === 0;
      if (!blocks.length && reason !== 'Krank' && (weekend || day < first)) continue;
      const { gross, breaks } = summarize(blocks);
      const entry = balance.get(day);
      let net = entry ? entry[2] : null;
      if (day === today && net === null) {
        net = Math.round(Number(states[c.today_total_entity]?.state || 0) * 60);
      }
      const off = reason || (!blocks.length && !targets.has(day) ? 'Frei' : null);
      const running = blocks.some((b) => b.running);
      days.push({
        day, date: d, blocks, running, net, off, breaks, weekend,
        today: day === today,
        inMonth: d.getMonth() === this._month.getMonth(),
        // Beim laufenden Tag weichen Brutto und Netto nur durch Rundung ab, solange keine Pflichtpause fällig ist.
        deducted: net === null || (running && gross <= 360) ? 0 : Math.max(0, gross - net),
        saldo: entry ? entry[1] : null,
      });
    }
    return days.reverse();
  }

  _render() {
    if (!this._config || !this._hass) return;
    const title = this._month.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    const now = new Date();
    // Kommende Monate zeigen bereits eingetragene Abwesenheiten.
    const last = this._month >= new Date(now.getFullYear() + 1, now.getMonth(), 1);
    const nav = `${this._today()}
      <header>
        <h1>${title}</h1>
        <button class="icon" data-act="prev" aria-label="Vorheriger Monat"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
        <button class="icon" data-act="next" aria-label="Nächster Monat" ${last ? 'disabled' : ''}><ha-icon icon="mdi:chevron-right"></ha-icon></button>
        <button class="icon" data-act="export" aria-label="Als Excel-Datei speichern" title="Als Excel-Datei speichern" disabled><ha-icon icon="mdi:microsoft-excel"></ha-icon></button>
        <button class="icon" data-act="add" aria-label="Nachtragen" title="Nachtragen"><ha-icon icon="mdi:plus"></ha-icon></button>
      </header>`;
    if (this._error || !this._data) {
      this._main.innerHTML = `${nav}<p class="empty" role="status">${esc(this._error || 'Wird geladen …')}</p>`;
      return;
    }
    const days = this._days();
    const total = (list, key) => list.reduce((s, d) => s + d[key], 0);
    const done = days.filter((d) => d.saldo !== null);
    const month = done.filter((d) => d.inMonth);
    const saldo = total(month, 'saldo');
    const net = total(month, 'net');
    const open = days.some((d) => d.today && d.inMonth && d.saldo === null);
    const count = (reason) => days.filter((d) => d.inMonth && !d.weekend && d.off === reason).length;
    const urlaub = count('Urlaub');
    const krank = count('Krank');
    const info = [
      `Soll ${duration(net - saldo)} h${open ? ', heute noch nicht mitgezählt' : ''}`,
      urlaub && `${urlaub} ${urlaub === 1 ? 'Urlaubstag' : 'Urlaubstage'}`,
      krank && `${krank} ${krank === 1 ? 'Krankheitstag' : 'Krankheitstage'}`,
    ].filter(Boolean).join(' · ');

    const weeks = new Map();
    for (const d of days) {
      const key = isoDay(monday(d.date));
      if (!weeks.has(key)) weeks.set(key, []);
      weeks.get(key).push(d);
    }
    const list = [...weeks.values()].map((week) => {
      const counted = week.filter((d) => d.saldo !== null);
      const sums = counted.length
        ? `<span class="net">${duration(total(counted, 'net'))} h</span>${this._saldo(total(counted, 'saldo'))}` : '';
      return `<section><div class="week"><span class="grow">Woche ${isoWeek(week[0].date)}</span>${sums}</div>${week.map((d) => this._row(d)).join('')}</section>`;
    }).join('');
    this._main.innerHTML = `${nav}
      <div class="month"><span class="grow">Gesamter Monat<small>${info}</small></span>
        <span class="net">${duration(net)} h</span>${this._saldo(saldo)}</div>
      ${days.length ? list : '<p class="empty">In diesem Monat gibt es keine Einträge.</p>'}`;
    this._main.querySelector('[data-act=export]').disabled = !days.some((d) => d.inMonth);
  }

  /** Zeitleiste des heutigen Tages, unabhängig vom angezeigten Monat. */
  _today() {
    const { states } = this._hass;
    const c = this._config;
    const now = new Date();
    const at = (seconds) => new Date(seconds * 1000);
    const { bloecke = [], pausen = [], soll_ende: goalTime } = states[c.today_entity]?.attributes || {};
    const blocks = (bloecke || [])
      .filter((b) => isoDay(at(b.von)) === isoDay(now))
      .map((b) => ({ location: b.ort, start: at(b.von), end: b.bis === null ? now : at(b.bis), running: b.bis === null }))
      .sort((a, b) => a.start - b.start);
    if (!blocks.length) return '';
    const total = states[c.today_total_entity];
    const net = Math.round(Number(total?.state || 0) * 60);
    const balance = Number(states[c.today_balance_entity]?.state);
    const known = Number.isFinite(balance);
    const saldo = known ? Math.round(balance * 60) : 0;
    const target = known ? Math.round((Number(total?.state || 0) - balance) * 60) : 0;
    const running = blocks.some((b) => b.running);
    const goal = running && goalTime ? at(goalTime) : null;

    // Überstunden sind die zuletzt gearbeiteten Minuten über dem Soll.
    const segments = [];
    let over = Math.max(0, saldo) * 60000;
    for (const b of [...blocks].reverse()) {
      const split = new Date(Math.max(b.start, b.end - over));
      over -= b.end - split;
      if (split < b.end) segments.unshift({ kind: 'over', label: `Überstunden, ${b.location}`, from: split, to: b.end });
      if (split > b.start) segments.unshift({ kind: 'work', label: b.location, from: b.start, to: split });
    }
    for (const p of pausen || []) segments.push({ kind: 'pause', label: 'Pause', from: at(p.von), to: at(p.bis) });
    if (goal > now) segments.push({ kind: 'rest', label: 'Noch bis zum Soll', from: now, to: goal });

    const from = new Date(blocks[0].start);
    from.setMinutes(0, 0, 0);
    const to = new Date(Math.max(...segments.map((g) => g.to)));
    to.setMinutes(to.getMinutes() ? 60 : 0, 0, 0);
    const pos = (d) => ((d - from) / (to - from)) * 100;
    const hours = Math.round((to - from) / 3600000);
    const step = hours > 6 ? 2 : 1;
    const ticks = Array.from({ length: Math.floor(hours / step) + 1 }, (_, i) => new Date(from.getTime() + i * step * 3600000));
    const names = { work: 'Arbeit', over: 'Überstunden', pause: 'Pause', rest: 'Noch bis zum Soll' };
    const legend = Object.entries(names).filter(([kind]) => segments.some((g) => g.kind === kind));

    let info = 'Kein Soll';
    if (Number(total?.attributes?.krank_heute) > 0) info = 'Krank, zählt mit ±0';
    else if (!known) info = '';
    else if (goal) info = `von ${duration(target)} h, Soll erreicht um ${clock(goal)}`;
    else if (saldo < 0) info = `von ${duration(target)} h`;
    else if (target > 0) info = `Soll von ${duration(target)} h erreicht`;
    const end = saldo < 0 ? `<span class="saldo open">noch ${duration(-saldo)} h</span>` : known ? this._saldo(saldo) : '';
    return `
      <div class="today">
        <div class="month"><span class="grow">Heute<small>${info}</small></span><span class="net">${duration(net)} h</span>${end}</div>
        <div class="bar" role="img" aria-label="${esc(segments.map((g) => `${g.label} ${clock(g.from)} bis ${clock(g.to)}`).join(', '))}">
          ${segments.map((g) => `<i class="${g.kind}" style="left:${pos(g.from)}%;width:${pos(g.to) - pos(g.from)}%" title="${esc(g.label)} ${clock(g.from)}–${clock(g.to)}"></i>`).join('')}
          ${now <= to ? `<i class="now" style="left:${pos(now)}%" title="Jetzt ${clock(now)}"></i>` : ''}
        </div>
        <div class="axis" aria-hidden="true">${ticks.map((t) => `<span style="left:${pos(t)}%">${t.getHours()}</span>`).join('')}</div>
        <div class="legend" aria-hidden="true">${legend.map(([kind, name]) => `<span><i class="${kind}"></i>${name}</span>`).join('')}</div>
      </div>`;
  }

  _saldo(min) {
    return `<span class="saldo ${min > 0 ? 'plus' : min < 0 ? 'minus' : ''}">${signed(min)} h</span>`;
  }

  _row(d) {
    const weekday = WEEKDAYS[d.date.getDay()];
    const places = [...new Set(d.blocks.map((b) => b.location))];
    const icon = d.blocks.length
      ? this._config.locations[places[0]] || 'mdi:briefcase'
      : { Urlaub: 'mdi:beach', Krank: 'mdi:emoticon-sick-outline', Feiertag: 'mdi:party-popper', Frei: 'mdi:calendar-blank' }[d.off] || 'mdi:alert-circle-outline';
    let primary = d.off || 'Keine Zeiten erfasst';
    let secondary = '';
    let end = '';
    if (d.blocks.length) {
      const last = new Date(Math.max(...d.blocks.map((b) => b.end)));
      primary = `${clock(d.blocks[0].start)} – ${d.running ? 'läuft' : clock(last)}`;
      const parts = [places.map(esc).join(', ')];
      if (d.off) parts.push(d.off);
      if (d.breaks.length) parts.push(`Pause ${d.breaks.map((p) => `${clock(p.from)}–${clock(p.to)}`).join(', ')}`);
      if (d.deducted) parts.push(d.breaks.length ? `${d.deducted} min abgezogen` : `${d.deducted} min Pause`);
      secondary = parts.join(' · ');
      end = `<span class="net">${duration(d.net ?? 0)} h</span>`;
    }
    const goal = this._hass.states[this._config.today_entity]?.attributes?.soll_ende;
    if (d.saldo !== null) end = `${end || '<span class="net">0:00 h</span>'}${this._saldo(d.saldo)}`;
    else if (d.running) end += `<span class="saldo open">${goal ? `Soll ${clock(new Date(goal * 1000))}` : ''}</span>`;
    return `
      <div class="day${d.inMonth ? '' : ' other'}${d.blocks.length ? '' : ' none'}${d.running ? ' running' : ''}" data-day="${d.day}" role="button" tabindex="0"
        aria-label="${weekday} ${d.date.getDate()}.${d.date.getMonth() + 1}., ${esc(primary)}, bearbeiten">
        <span class="date">${weekday}<b>${d.date.getDate()}</b></span>
        <span class="badge"><ha-icon icon="${esc(icon)}"></ha-icon></span>
        <span class="grow">${primary}<small>${secondary}</small></span>
        ${end}
      </div>`;
  }

  _onClick(e) {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'prev' || act === 'next') {
      this._month = new Date(this._month.getFullYear(), this._month.getMonth() + (act === 'next' ? 1 : -1), 1);
      this._data = null;
      this._render();
      this._load();
    } else if (act === 'export') {
      this._export();
    } else if (act === 'add') {
      this._openEditor(isoDay(new Date()), true, 'work');
    } else {
      const day = e.target.closest('.day')?.dataset.day;
      if (day) this._openEditor(day);
    }
  }

  /** Speichert den angezeigten Monat als Excel-Datei. Die Summen stimmen mit der Karte überein. */
  _export() {
    const days = this._days().filter((d) => d.inMonth).reverse();
    const hours = (min) => [min / 1440, CELL.hours];
    const time = (d) => [(d.getHours() * 60 + d.getMinutes()) / 1440, CELL.time];
    const rows = [XLSX_COLUMNS.map(([name]) => [name, XLSX_TEXT_COLUMNS.includes(name) ? CELL.headText : CELL.head])];
    for (const d of days) {
      const worked = d.blocks.length > 0;
      const counted = d.saldo !== null;
      const pause = d.breaks.reduce((sum, p) => sum + (p.to - p.from) / 60000, 0);
      rows.push([
        [isoWeek(d.date), CELL.number],
        [WEEKDAYS[d.date.getDay()], CELL.number],
        [(Date.UTC(d.date.getFullYear(), d.date.getMonth(), d.date.getDate()) - Date.UTC(1904, 0, 1)) / 86400000, CELL.date],
        worked && time(d.blocks[0].start),
        worked && !d.running && time(new Date(Math.max(...d.blocks.map((b) => b.end)))),
        d.breaks.length > 0 && [d.breaks.map((p) => `${clock(p.from)}–${clock(p.to)}`).join(', '), CELL.text],
        worked && counted && hours(Math.round(pause)),
        worked && counted && hours(d.deducted),
        counted && hours(d.net),
        counted && hours(d.net - d.saldo),
        counted && [d.saldo / 1440, CELL.saldo],
        worked && [[...new Set(d.blocks.map((b) => b.location))].join(', '), CELL.text],
        [counted || !worked ? d.off || (worked ? '' : 'Keine Zeiten erfasst') : [d.off, d.running ? 'läuft, nicht mitgezählt' : 'noch nicht mitgezählt'].filter(Boolean).join(', '), CELL.text],
      ]);
    }
    const last = rows.length;
    const sum = (column, style) => [
      rows.slice(1).reduce((total, row) => total + (row[column] ? row[column][0] : 0), 0), style,
      `SUM(${String.fromCharCode(65 + column)}2:${String.fromCharCode(65 + column)}${last})`,
    ];
    rows.push(XLSX_COLUMNS.map((_, i) => {
      if (i === 0) return ['Summe', CELL.sumText];
      if (i === 10) return sum(i, CELL.sumSaldo);
      return i >= 6 && i <= 9 ? sum(i, CELL.sumHours) : ['', CELL.sumText];
    }));
    const count = (reason) => days.filter((d) => !d.weekend && d.off === reason).length;
    rows.push([], [['Urlaubstage', CELL.text], null, [count('Urlaub'), CELL.number]], [['Krankheitstage', CELL.text], null, [count('Krank'), CELL.number]]);

    const link = document.createElement('a');
    link.href = URL.createObjectURL(workbook(this._month.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }), rows));
    link.download = `${this._config.title}_${isoDay(this._month).slice(0, 7)}.xlsx`;
    this.shadowRoot.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }

  /* ---------- Bearbeiten ---------- */

  async _openEditor(day, pickDate = false, mode = null) {
    if (!day) return;
    const date = parseDay(day);
    let blocks = [];
    let sick = null;
    try {
      const events = await this._events(this._config.calendar, date, addDays(date, 1));
      blocks = (events || [])
        .filter((e) => e.start.dateTime && isoDay(new Date(e.start.dateTime)) === day)
        .map((e) => ({ uid: e.uid, location: e.summary, description: e.description, start: new Date(e.start.dateTime), end: new Date(e.end.dateTime) }));
      sick = (events || []).filter((e) => this._isSick(e)).map((e) => this._span(e)).find((e) => e.from <= day && day <= e.to) || null;
    } catch (err) {
      this._error = err.message;
      this._render();
      return;
    }
    const today = isoDay(new Date());
    if (day === today) blocks.push(...this._todayBlocks(today));
    blocks.sort((a, b) => a.start - b.start);
    this._edit = { day, blocks, sick, entries: toEntries(blocks) };
    const heading = date.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    this._dialog.innerHTML = `
      <form method="dialog">
        <h2>${pickDate ? 'Nachtragen' : heading}</h2>
        <div class="tabs"><button type="button" data-act="tab" data-mode="work">Arbeitszeit</button><button type="button" data-act="tab" data-mode="sick">Krank</button></div>
        <div class="work">
        ${pickDate ? `<label class="field">Tag<input id="date" type="date" value="${day}" max="${today}"></label>` : ''}
        <div class="entries"></div>
        <button type="button" class="text" data-act="new"><ha-icon icon="mdi:plus"></ha-icon>Weiterer Arbeitsblock</button>
        <p class="hint">Pausen ab 15 Minuten werden auf die gesetzliche Pause angerechnet.</p>
        </div>
        <div class="sick">
          <div class="times">
            <label class="field">Erster Tag<input id="sick-from" type="date" value="${sick?.from || day}"></label>
            <label class="field">Letzter Tag<input id="sick-to" type="date" value="${sick?.to || day}"></label>
            ${sick ? '<button type="button" class="icon" data-act="remove-sick" aria-label="Krankheit löschen" title="Krankheit löschen"><ha-icon icon="mdi:delete"></ha-icon></button>' : ''}
          </div>
          <p class="hint">Krankheitstage zählen mit ±0, auch wenn an ihnen gearbeitet wurde.</p>
        </div>
        <p class="error" role="alert"></p>
        <div class="actions"><button type="button" class="text" data-act="cancel">Abbrechen</button>
          <button type="button" class="primary" data-act="save">Speichern</button></div>
      </form>`;
    this._edit.entries.forEach((entry, i) => this._appendEntry(entry, i));
    if (!blocks.length || pickDate) this._addEntry();
    this._setMode(mode || (!blocks.length && (sick || day > today) ? 'sick' : 'work'));
    if (!this._dialog.open) this._dialog.showModal();
  }

  _setMode(mode) {
    this._edit.mode = mode;
    this._dialog.querySelector('.work').hidden = mode !== 'work';
    this._dialog.querySelector('.sick').hidden = mode !== 'sick';
    this._dialog.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    this._dialog.querySelector('.error').textContent = '';
  }

  _appendEntry(entry, i) {
    const known = Object.keys(this._config.locations);
    const names = known.includes(entry.location) ? known : [entry.location, ...known];
    this._dialog.querySelector('.entries').insertAdjacentHTML('beforeend', `
      <fieldset data-index="${i}">
        <div class="line"><select aria-label="Arbeitsort" ${entry.running ? 'disabled' : ''}>${names.map((n) => `<option ${n === entry.location ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          ${entry.running ? '' : '<button type="button" class="icon" data-act="remove" aria-label="Arbeitsblock löschen" title="Arbeitsblock löschen"><ha-icon icon="mdi:delete"></ha-icon></button>'}</div>
        <div class="times">
          <label class="field">Beginn<input type="time" class="from" value="${entry.start ? inputTime(entry.start) : ''}"></label>
          ${entry.running ? '<span class="field">Ende<span class="runs">läuft noch</span></span>'
      : `<label class="field">Ende<input type="time" class="to" value="${entry.end ? inputTime(entry.end) : ''}"></label>`}
        </div>
        <div class="breaks">${entry.breaks.map((p) => this._breakRow(p)).join('')}</div>
        <button type="button" class="text" data-act="break"><ha-icon icon="mdi:coffee"></ha-icon>Pause hinzufügen</button>
      </fieldset>`);
  }

  _breakRow(p) {
    return `
      <div class="times break">
        <label class="field">Pause von<input type="time" class="from" value="${p ? inputTime(p.from) : ''}"></label>
        <label class="field">bis<input type="time" class="to" value="${p ? inputTime(p.to) : ''}"></label>
        <button type="button" class="icon" data-act="remove-break" aria-label="Pause löschen" title="Pause löschen"><ha-icon icon="mdi:close"></ha-icon></button>
      </div>`;
  }

  _addEntry() {
    const entry = { location: Object.keys(this._config.locations)[0], breaks: [], blocks: [] };
    this._appendEntry(entry, this._edit.entries.push(entry) - 1);
  }

  _onDialogClick(e) {
    const button = e.target.closest('[data-act]');
    if (!button) return;
    const act = button.dataset.act;
    if (act === 'cancel') this._dialog.close();
    if (act === 'new') this._addEntry();
    if (act === 'tab') this._setMode(button.dataset.mode);
    if (act === 'remove-sick') {
      // Gelöscht wird erst beim Speichern, bis dahin lässt es sich zurücknehmen.
      const removed = !this._edit.sickRemoved;
      this._edit.sickRemoved = removed;
      this._dialog.querySelectorAll('.sick input').forEach((el) => { el.disabled = removed; });
      this._toggleRemove(button, removed, 'Krankheit löschen');
    }
    if (act === 'save') this._save(button);
    if (act === 'break') {
      const list = button.closest('fieldset').querySelector('.breaks');
      list.insertAdjacentHTML('beforeend', this._breakRow());
      list.lastElementChild.querySelector('input').focus();
    }
    if (act === 'remove-break') button.closest('.break').remove();
    if (act === 'remove') {
      const row = button.closest('fieldset');
      const entry = this._edit.entries[row.dataset.index];
      if (!entry.blocks.length) {
        row.remove();
        return;
      }
      // Gelöscht wird erst beim Speichern, bis dahin lässt es sich zurücknehmen.
      entry.removed = !entry.removed;
      row.classList.toggle('removed', entry.removed);
      row.querySelectorAll('input, select, button').forEach((el) => { el.disabled = entry.removed && el !== button; });
      this._toggleRemove(button, entry.removed, 'Arbeitsblock löschen');
    }
  }

  _toggleRemove(button, removed, text) {
    const label = removed ? 'Löschen zurücknehmen' : text;
    button.setAttribute('aria-label', label);
    button.title = label;
    button.querySelector('ha-icon').setAttribute('icon', removed ? 'mdi:undo' : 'mdi:delete');
  }

  async _sickChanges() {
    const { sick, sickRemoved } = this._edit;
    if (sickRemoved) return [{ type: 'delete', block: sick }];
    const from = this._dialog.querySelector('#sick-from').value;
    const to = this._dialog.querySelector('#sick-to').value;
    if (!from || !to) throw new Error('Bitte den ersten und letzten Tag angeben.');
    if (to < from) throw new Error('Der letzte Tag darf nicht vor dem ersten liegen.');
    if (sick && sick.from === from && sick.to === to) return [];
    const events = await this._events(this._config.calendar, parseDay(from), addDays(parseDay(to), 1));
    const others = (events || []).filter((e) => this._isSick(e) && e.uid !== sick?.uid).map((e) => this._span(e));
    if (others.some((e) => e.from <= to && e.to >= from)) throw new Error('Für diesen Zeitraum ist schon Krankheit eingetragen.');
    return [{ type: sick ? 'update' : 'create', block: sick, allDay: true, start: from, end: isoDay(addDays(parseDay(to), 1)), location: this._config.sick_title }];
  }

  /** Liest das Formular und liefert die nötigen Änderungen. Wirft bei ungültigen Zeiten. */
  _changes() {
    const { entries, day, blocks } = this._edit;
    const now = new Date();
    // Unveränderte Zeiten behalten ihre Sekunden und bei Blöcken über Mitternacht ihren Tag.
    const known = blocks.flatMap((b) => (b.running ? [b.start] : [b.start, b.end]));
    const time = (value) => known.find((k) => inputTime(k) === value) || new Date(`${day}T${value}:00`);
    const upserts = [];
    const deletes = [];
    const spans = [];
    this._dialog.querySelectorAll('fieldset').forEach((row) => {
      const entry = entries[row.dataset.index];
      const saved = entry.blocks.filter((b) => !b.running);
      if (entry.removed) {
        deletes.push(...saved.map((block) => ({ type: 'delete', block })));
        return;
      }
      const from = row.querySelector('.from').value;
      const to = row.querySelector('.to:not(.break .to)')?.value;
      const pauses = [...row.querySelectorAll('.break')]
        .map((p) => [p.querySelector('.from').value, p.querySelector('.to').value])
        .filter(([a, b]) => a || b);
      if (!entry.blocks.length && !from && !to && !pauses.length) return;
      if (!from || (!entry.running && !to)) throw new Error('Bitte Beginn und Ende angeben.');
      if (pauses.some(([a, b]) => !a || !b)) throw new Error('Bitte bei jeder Pause Beginn und Ende angeben.');
      const start = time(from);
      const end = entry.running ? now : time(to);
      if (end <= start) throw new Error('Das Ende muss nach dem Beginn liegen.');
      if (end > now) throw new Error('Zeiten in der Zukunft lassen sich nicht eintragen.');
      // Pausen teilen den Eintrag in einzelne Blöcke.
      const parts = [];
      let begin = start;
      for (const [a, b] of pauses.map((p) => p.map(time)).sort((x, y) => x[0] - y[0])) {
        if (b <= a) throw new Error('Das Ende einer Pause muss nach ihrem Beginn liegen.');
        if (a <= begin || b >= end) throw new Error('Pausen müssen innerhalb der Arbeitszeit liegen und dürfen sich nicht überschneiden.');
        parts.push({ start: begin, end: a });
        begin = b;
      }
      parts.push({ start: begin, end });
      spans.push({ start, end });
      const location = row.querySelector('select').value;
      if (entry.running) {
        const { start: runningStart } = parts.pop();
        if (+runningStart !== +entry.blocks.at(-1).start) upserts.push({ type: 'running', start: runningStart });
      }
      parts.forEach((part, i) => {
        const block = saved[i];
        if (!block) upserts.unshift({ type: 'create', ...part, location });
        else if (+block.start !== +part.start || +block.end !== +part.end || block.location !== location) {
          upserts.unshift({ type: 'update', block, ...part, location });
        }
      });
      deletes.push(...saved.slice(parts.length).map((block) => ({ type: 'delete', block })));
    });
    spans.sort((a, b) => a.start - b.start);
    if (spans.some((s, i) => i && s.start < spans[i - 1].end)) throw new Error('Die Arbeitsblöcke überschneiden sich.');
    // Erst schreiben, dann löschen: Bricht das Speichern ab, geht keine Zeit verloren.
    return [...upserts, ...deletes];
  }

  async _save(button) {
    const error = this._dialog.querySelector('.error');
    error.textContent = '';
    const entity_id = this._config.calendar;
    const local = (d) => `${isoDay(d)}T${inputTime(d)}:${pad(d.getSeconds())}`;
    const event = (ch) => {
      const data = { summary: ch.location, dtstart: ch.allDay ? ch.start : local(ch.start), dtend: ch.allDay ? ch.end : local(ch.end) };
      if (ch.block?.description) data.description = ch.block.description;
      return data;
    };
    button.disabled = true;
    try {
      const changes = this._edit.mode === 'sick' ? await this._sickChanges() : this._changes();
      for (const ch of changes) {
        if (ch.type === 'create') await this._hass.callWS({ type: 'calendar/event/create', entity_id, event: event(ch) });
        if (ch.type === 'update') await this._hass.callWS({ type: 'calendar/event/update', entity_id, uid: ch.block.uid, event: event(ch) });
        if (ch.type === 'delete') await this._hass.callWS({ type: 'calendar/event/delete', entity_id, uid: ch.block.uid });
        if (ch.type === 'running') {
          await this._hass.callService('input_datetime', 'set_datetime', { datetime: local(ch.start).replace('T', ' ') }, { entity_id: this._config.running_start_entity });
        }
      }
      this._dialog.close();
      if (changes.length) {
        // Stößt die Neuberechnung sofort an. Ohne Adminrechte läuft sie spätestens nach einer Minute.
        if (this._hass.user?.is_admin) await this._hass.callApi('POST', 'events/arbeitszeit_aktualisiert', {}).catch(() => {});
        await this._load();
      }
    } catch (err) {
      error.textContent = err.message || 'Speichern hat nicht geklappt.';
    }
    button.disabled = false;
  }
}

const STYLE = `
:host { display:block; }
ha-card { container-type:inline-size; padding-bottom:8px; overflow:hidden; font-variant-numeric:tabular-nums; }
ha-card, dialog { color:var(--primary-text-color); font-size:var(--ha-font-size-m,14px); line-height:20px; }
button { font:inherit; color:inherit; background:none; border:0; cursor:pointer; }
button:disabled { opacity:.38; cursor:default; }
button:hover:not(:disabled) { background:color-mix(in srgb, currentColor 8%, transparent); }
:focus-visible { outline:2px solid var(--primary-color); outline-offset:-2px; }
small { display:block; font-size:var(--ha-font-size-s,12px); line-height:16px; color:var(--secondary-text-color); font-weight:400; }
.icon { width:44px; height:44px; padding:0; border-radius:50%; flex:none; color:var(--secondary-text-color); }
header { display:flex; align-items:center; padding:8px 8px 0 16px; }
h1 { flex:1; margin:0; font-size:var(--ha-card-header-font-size,24px); line-height:44px; font-weight:400; color:var(--ha-card-header-color,var(--primary-text-color)); }
.month, .week, .day { display:flex; align-items:center; gap:16px; padding:0 16px; }
.month { padding-top:12px; padding-bottom:16px; font-size:var(--ha-font-size-l,16px); font-weight:500; }
.today { padding-bottom:12px; border-bottom:1px solid var(--divider-color); }
.today .month { padding-bottom:12px; }
.bar { position:relative; height:20px; margin:0 24px; border-radius:4px; background:color-mix(in srgb, var(--primary-text-color) 5%, transparent); }
.bar i { position:absolute; top:0; bottom:0; box-sizing:border-box; border-radius:4px; }
.bar i:not(.now) { box-shadow:0 0 0 1px var(--ha-card-background,var(--card-background-color,#fff)); }
.work { background:var(--worktime-work-color,#187a3a); }
.over { background:var(--worktime-overtime-color,#f07800); }
.pause { background:repeating-linear-gradient(135deg, color-mix(in srgb, var(--primary-text-color) 38%, transparent) 0 2px, transparent 2px 6px); }
.rest { background:color-mix(in srgb, var(--worktime-work-color,#187a3a) 24%, transparent); }
:host([dark]) .rest { background:color-mix(in srgb, var(--worktime-work-color,#187a3a) 48%, transparent); }
.bar .now { width:2px; margin-left:-1px; top:-4px; bottom:-4px; background:var(--primary-text-color); }
.axis { position:relative; height:16px; margin:6px 24px 0; font-size:12px; line-height:16px; color:var(--secondary-text-color); }
.axis span { position:absolute; transform:translateX(-50%); }
.legend { display:flex; flex-wrap:wrap; gap:4px 16px; padding:8px 16px 0; font-size:12px; line-height:16px; color:var(--secondary-text-color); }
.legend span { display:inline-flex; align-items:center; gap:6px; }
.legend i { width:12px; height:12px; border-radius:3px; }
.week { min-height:40px; font-weight:500; background:color-mix(in srgb, var(--primary-text-color) 4%, transparent); }
.grow { flex:1; min-width:0; }
.day { min-height:56px; cursor:pointer; box-sizing:border-box; padding-top:6px; padding-bottom:6px; }
.day + .day { border-top:1px solid var(--divider-color); }
.day:hover { background:color-mix(in srgb, var(--primary-text-color) 4%, transparent); }
.day.other { opacity:.55; }
.day.none .grow { color:var(--secondary-text-color); }
.date { width:24px; flex:none; text-align:center; font-size:12px; line-height:16px; color:var(--secondary-text-color); }
.date b { display:block; font-size:16px; line-height:20px; font-weight:500; color:var(--primary-text-color); }
.badge { width:36px; height:36px; border-radius:50%; flex:none; display:grid; place-items:center; --tone:var(--state-icon-color,var(--secondary-text-color));
  color:var(--tone); background:color-mix(in srgb, var(--tone) 14%, transparent); --mdc-icon-size:22px; }
.running .badge { --tone:var(--primary-color); }
.none .badge { --tone:var(--disabled-text-color,#9e9e9e); }
.net, .saldo { text-align:right; white-space:nowrap; flex:none; }
.net { min-width:62px; }
.saldo { min-width:68px; font-weight:500; }
.plus { color:color-mix(in srgb, var(--success-color,#43a047) 78%, var(--primary-text-color)); }
.minus { color:color-mix(in srgb, var(--error-color,#db4437) 88%, var(--primary-text-color)); }
.open { font-weight:400; color:var(--secondary-text-color); }
.empty { padding:16px; margin:0; color:var(--secondary-text-color); }
@container (max-width:460px) {
  .month, .week, .day { gap:10px; }
  .badge { display:none; }
  h1 { font-size:20px; }
  header .icon { width:40px; }
  .date { margin-right:4px; }
  .net { min-width:58px; } .saldo { min-width:64px; }
}
dialog { background:var(--ha-dialog-surface-background,var(--ha-card-background,var(--card-background-color,#fff))); border:0; border-radius:var(--ha-dialog-border-radius,28px);
  padding:24px; width:min(440px, calc(100vw - 32px)); box-sizing:border-box; box-shadow:0 8px 32px rgba(0,0,0,.3); }
:host([dark]) dialog { color-scheme:dark; }
dialog::backdrop { background:rgba(0,0,0,.45); }
h2 { margin:0 0 16px; font-size:22px; line-height:28px; font-weight:400; }
.tabs { display:flex; gap:4px; padding:4px; margin-bottom:16px; border-radius:22px; background:color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
.tabs button { flex:1; min-height:36px; border-radius:18px; font-weight:500; color:var(--secondary-text-color); }
.tabs button[aria-pressed=true] { background:color-mix(in srgb, var(--primary-color) 18%, transparent); color:var(--primary-text-color); }
[hidden] { display:none; }
.sick .times { margin-top:0; }
fieldset { margin:0 0 12px; padding:12px; border:1px solid var(--divider-color); border-radius:var(--ha-card-border-radius,12px); min-width:0; }
fieldset.removed :is(select, .times, .text) { opacity:.4; text-decoration:line-through; }
.line, .times { display:flex; gap:8px; align-items:flex-end; }
.times { margin-top:10px; }
.break .icon { margin-right:-4px; }
.field { flex:1; min-width:0; display:block; font-size:12px; line-height:18px; color:var(--secondary-text-color); }
.work > .field { margin-bottom:12px; }
input, select, .runs { display:block; font:inherit; font-size:16px; color:var(--primary-text-color); background:var(--input-fill-color,rgba(128,128,128,.12)); border:0;
  border-radius:8px; height:44px; width:100%; min-width:0; padding:0 10px; box-sizing:border-box; }
.runs { background:none; line-height:44px; padding:0; }
option { background:var(--card-background-color,#fff); color:var(--primary-text-color); }
.text { display:inline-flex; align-items:center; gap:8px; min-height:40px; padding:0 12px; border-radius:20px; font-weight:500; color:var(--primary-color); --mdc-icon-size:20px; }
fieldset .text { margin:8px 0 -4px -8px; }
.hint { margin:8px 0 0; font-size:12px; line-height:16px; color:var(--secondary-text-color); }
.error { margin:8px 0; min-height:20px; color:var(--error-color,#db4437); }
.actions { display:flex; justify-content:flex-end; gap:8px; }
.primary { min-height:40px; padding:0 20px; border-radius:20px; font-weight:500; background:var(--primary-color); color:var(--text-primary-color,#fff); }
.primary:hover:not(:disabled) { background:color-mix(in srgb, var(--primary-color) 88%, #000); }
`;

if (!customElements.get('worktime-card')) customElements.define('worktime-card', WorktimeCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'worktime-card', name: 'Worktime Card', description: `Arbeitszeiten mit Plus und Minus je Tag, Woche und Monat (v${VERSION})` });
