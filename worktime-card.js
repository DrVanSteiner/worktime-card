/* Worktime Card: view and edit working hours in Home Assistant */
const VERSION = '0.8.1';

const DEFAULTS = {
  title: '',
  calendar: 'calendar.worktime',
  balance_entity: 'sensor.worktime_daily_balance',
  target_entity: 'sensor.worktime_target_month',
  today_entity: 'sensor.worktime_timeline',
  today_total_entity: 'sensor.worktime_today',
  today_balance_entity: 'sensor.worktime_balance_today',
  running_start_entity: 'input_datetime.worktime_block_start',
  running_location_entity: 'input_text.worktime_block_location',
  workday_calendar: 'calendar.workday_sensor_calendar',
  refresh_event: 'worktime_updated',
  absence_calendars: [],
  absence_match: ['vacation'],
  sick_title: 'Sick',
  free_days: [],
  settings: [],
  settings_pin_entity: '',
  locations: {
    'Home office': 'mdi:home-account',
    Office: 'mdi:office-building',
  },
};

// Names of the sensor attributes, and of the keys inside blocks and breaks.
const ATTRIBUTES = {
  days: 'days',
  target_days: 'target_days',
  blocks: 'blocks',
  breaks: 'breaks',
  target_end: 'target_end',
  sick_today: 'sick_today',
  location: 'location',
  start: 'start',
  end: 'end',
};

const STRINGS = {
  en: {
    title: 'Worktime',
    dateFormat: 'yyyy\\-mm\\-dd',
    today: 'Today', month: 'Whole month', week: 'Week', loading: 'Loading …',
    previousMonth: 'Previous month', nextMonth: 'Next month', add: 'Add entry', export: 'Save as Excel file',
    vacation: 'Vacation', sick: 'Sick', holiday: 'Public holiday', free: 'Day off', noTimes: 'No times recorded',
    noEntries: 'There are no entries in this month.',
    target: (time) => `Target ${time} h`, notCounted: ', today not counted yet',
    vacationDays: (n) => `${n} vacation ${n === 1 ? 'day' : 'days'}`, sickDays: (n) => `${n} sick ${n === 1 ? 'day' : 'days'}`,
    noTarget: 'No target', sickToday: 'Sick, counts as ±0', of: (time) => `of ${time} h`,
    reachedAt: (time) => `, target reached at ${time}`, reached: (time) => `Target of ${time} h reached`, left: (time) => `${time} h left`,
    work: 'Work', overtime: 'Overtime', break: 'Break', rest: 'Left until target', now: 'Now', range: (from, to) => `${from} to ${to}`,
    running: 'running', targetAt: (time) => `Target ${time}`, breaks: (list) => `Break ${list}`,
    deducted: (min) => `${min} min deducted`, deductedBreak: (min) => `${min} min break`, edit: 'edit',
    worktime: 'Worktime', day: 'Day', addBlock: 'Add work block', breakHint: 'Breaks of 15 minutes or more count towards the statutory break.',
    firstDay: 'First day', lastDay: 'Last day', deleteSick: 'Delete sick leave', sickHint: 'Sick days count as ±0, even if you worked on them.',
    cancel: 'Cancel', save: 'Save', location: 'Location', deleteBlock: 'Delete work block', start: 'Start', end: 'End', stillRunning: 'still running',
    addBreak: 'Add break', breakFrom: 'Break from', breakTo: 'to', deleteBreak: 'Delete break', undoDelete: 'Undo delete',
    settings: 'Settings', pin: 'PIN', unlock: 'Open', pinHint: 'Choose a PIN of 4 to 8 digits. It is needed every time the settings are opened.',
    newPin: 'New PIN', repeatPin: 'Repeat PIN', setPin: 'Set PIN', changePin: 'Change PIN',
    wrongPin: 'The PIN is wrong.', pinFormat: 'The PIN must have 4 to 8 digits.', pinMismatch: 'The two PINs do not match.',
    days: (n) => `${n} ${n === 1 ? 'day' : 'days'}`, account: 'Time account', thisWeek: 'This week', thisMonth: 'This month', balanceHours: 'Balance in hours',
    perWeek: 'Plus and minus per week', perMonth: 'Plus and minus per month', shortWeek: (n) => `W${n}`, noBalance: 'There is no finished workday yet.',
    ranges: { quarter: '3 months', year: 'Year', all: 'All' }, accountInfo: (balance, date) => `Balance ${balance} h on ${date}`,
    entityMissing: (id) => `${id} is not available.`, invalidValue: (name) => `Please enter a valid value for "${name}".`,
    columns: { week: 'Week', day: 'Day', date: 'Date', start: 'Start', end: 'End', breaks: 'Breaks', taken: 'Break taken', deducted: 'Break deducted', net: 'Worktime', target: 'Target', balance: 'Balance', location: 'Location', note: 'Note' },
    total: 'Total', vacationTotal: 'Vacation days', sickTotal: 'Sick days', runningNotCounted: 'running, not counted', notCountedYet: 'not counted yet',
    calendarMissing: (id) => `${id} was not found.`, loadFailed: 'The calendar could not be loaded.', saveFailed: 'Saving failed.',
    needSickDays: 'Please enter the first and last day.', sickOrder: 'The last day must not be before the first day.', sickOverlap: 'Sick leave is already entered for this period.',
    needTimes: 'Please enter start and end.', needBreakTimes: 'Please enter start and end for every break.', endOrder: 'The end must be after the start.',
    future: 'Times in the future cannot be entered.', breakOrder: 'The end of a break must be after its start.',
    breakOutside: 'Breaks must be within the worktime and must not overlap.', blockOverlap: 'The work blocks overlap.',
  },
  de: {
    title: 'Arbeitszeit',
    dateFormat: 'dd\\.mm\\.yyyy',
    today: 'Heute', month: 'Gesamter Monat', week: 'Woche', loading: 'Wird geladen …',
    previousMonth: 'Vorheriger Monat', nextMonth: 'Nächster Monat', add: 'Nachtragen', export: 'Als Excel-Datei speichern',
    vacation: 'Urlaub', sick: 'Krank', holiday: 'Feiertag', free: 'Frei', noTimes: 'Keine Zeiten erfasst',
    noEntries: 'In diesem Monat gibt es keine Einträge.',
    target: (time) => `Soll ${time} h`, notCounted: ', heute noch nicht mitgezählt',
    vacationDays: (n) => `${n} ${n === 1 ? 'Urlaubstag' : 'Urlaubstage'}`, sickDays: (n) => `${n} ${n === 1 ? 'Krankheitstag' : 'Krankheitstage'}`,
    noTarget: 'Kein Soll', sickToday: 'Krank, zählt mit ±0', of: (time) => `von ${time} h`,
    reachedAt: (time) => `, Soll erreicht um ${time}`, reached: (time) => `Soll von ${time} h erreicht`, left: (time) => `noch ${time} h`,
    work: 'Arbeit', overtime: 'Überstunden', break: 'Pause', rest: 'Noch bis zum Soll', now: 'Jetzt', range: (from, to) => `${from} bis ${to}`,
    running: 'läuft', targetAt: (time) => `Soll ${time}`, breaks: (list) => `Pause ${list}`,
    deducted: (min) => `${min} min abgezogen`, deductedBreak: (min) => `${min} min Pause`, edit: 'bearbeiten',
    worktime: 'Arbeitszeit', day: 'Tag', addBlock: 'Weiterer Arbeitsblock', breakHint: 'Pausen ab 15 Minuten werden auf die gesetzliche Pause angerechnet.',
    firstDay: 'Erster Tag', lastDay: 'Letzter Tag', deleteSick: 'Krankheit löschen', sickHint: 'Krankheitstage zählen mit ±0, auch wenn an ihnen gearbeitet wurde.',
    cancel: 'Abbrechen', save: 'Speichern', location: 'Arbeitsort', deleteBlock: 'Arbeitsblock löschen', start: 'Beginn', end: 'Ende', stillRunning: 'läuft noch',
    addBreak: 'Pause hinzufügen', breakFrom: 'Pause von', breakTo: 'bis', deleteBreak: 'Pause löschen', undoDelete: 'Löschen zurücknehmen',
    settings: 'Einstellungen', pin: 'PIN', unlock: 'Öffnen', pinHint: 'Lege eine PIN mit 4 bis 8 Ziffern fest. Sie wird bei jedem Öffnen der Einstellungen abgefragt.',
    newPin: 'Neue PIN', repeatPin: 'PIN wiederholen', setPin: 'PIN festlegen', changePin: 'PIN ändern',
    wrongPin: 'Die PIN ist falsch.', pinFormat: 'Die PIN muss 4 bis 8 Ziffern haben.', pinMismatch: 'Die beiden PINs stimmen nicht überein.',
    days: (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`, account: 'Arbeitszeitkonto', thisWeek: 'Diese Woche', thisMonth: 'Dieser Monat', balanceHours: 'Kontostand in Stunden',
    perWeek: 'Plus und Minus je Woche', perMonth: 'Plus und Minus je Monat', shortWeek: (n) => `KW ${n}`, noBalance: 'Es gibt noch keinen abgeschlossenen Arbeitstag.',
    ranges: { quarter: '3 Monate', year: 'Jahr', all: 'Gesamt' }, accountInfo: (balance, date) => `Kontostand ${balance} h am ${date}`,
    entityMissing: (id) => `${id} ist nicht verfügbar.`, invalidValue: (name) => `Bitte einen gültigen Wert für „${name}“ angeben.`,
    columns: { week: 'KW', day: 'Tag', date: 'Datum', start: 'Beginn', end: 'Ende', breaks: 'Pausen', taken: 'Pause genommen', deducted: 'Pause abgezogen', net: 'Arbeitszeit', target: 'Soll', balance: 'Plus/Minus', location: 'Arbeitsort', note: 'Bemerkung' },
    total: 'Summe', vacationTotal: 'Urlaubstage', sickTotal: 'Krankheitstage', runningNotCounted: 'läuft, nicht mitgezählt', notCountedYet: 'noch nicht mitgezählt',
    calendarMissing: (id) => `${id} wurde nicht gefunden.`, loadFailed: 'Der Kalender konnte nicht geladen werden.', saveFailed: 'Speichern hat nicht geklappt.',
    needSickDays: 'Bitte den ersten und letzten Tag angeben.', sickOrder: 'Der letzte Tag darf nicht vor dem ersten liegen.', sickOverlap: 'Für diesen Zeitraum ist schon Krankheit eingetragen.',
    needTimes: 'Bitte Beginn und Ende angeben.', needBreakTimes: 'Bitte bei jeder Pause Beginn und Ende angeben.', endOrder: 'Das Ende muss nach dem Beginn liegen.',
    future: 'Zeiten in der Zukunft lassen sich nicht eintragen.', breakOrder: 'Das Ende einer Pause muss nach ihrem Beginn liegen.',
    breakOutside: 'Pausen müssen innerhalb der Arbeitszeit liegen und dürfen sich nicht überschneiden.', blockOverlap: 'Die Arbeitsblöcke überschneiden sich.',
  },
};

const OFF_ICONS = { vacation: 'mdi:beach', sick: 'mdi:emoticon-sick-outline', holiday: 'mdi:party-popper', free: 'mdi:calendar-blank' };

const MIN_BREAK_MS = 15 * 60000;

/** Language of the texts, English unless there is a translation. */
function language(hass) {
  const lang = (hass?.locale?.language || hass?.language || 'en').split('-')[0];
  return STRINGS[lang] ? lang : 'en';
}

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

/** Gross time and breaks taken on a day. Overlaps count only once. */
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
 * Merges consecutive blocks at the same location into one entry.
 * The gaps between them are the breaks of that entry.
 */
function toEntries(blocks) {
  const entries = [];
  for (const b of blocks) {
    const last = entries.at(-1);
    if (last && last.location === b.location && b.start >= last.end) {
      if (inputTime(b.start) !== inputTime(last.end)) last.breaks.push({ from: last.end, to: b.start });
      last.end = b.end;
      last.running = b.running;
      last.pending = b.pending;
      last.blocks.push(b);
    } else {
      entries.push({ location: b.location, start: b.start, end: b.end, running: b.running, pending: b.pending, breaks: [], blocks: [b] });
    }
  }
  return entries;
}

/* ---------- Settings PIN ---------- */

/** SHA-256 as hex. crypto.subtle is missing when Home Assistant is opened over plain HTTP. */
function sha256(text) {
  const primes = [];
  for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
  const fraction = (x) => ((x - Math.floor(x)) * 2 ** 32) >>> 0;
  const k = primes.map((p) => fraction(Math.cbrt(p)));
  const hash = primes.slice(0, 8).map((p) => fraction(Math.sqrt(p)));
  const bytes = new TextEncoder().encode(text);
  const data = new DataView(new ArrayBuffer(Math.ceil((bytes.length + 9) / 64) * 64));
  bytes.forEach((b, i) => data.setUint8(i, b));
  data.setUint8(bytes.length, 0x80);
  data.setUint32(data.byteLength - 4, bytes.length * 8);
  const rotate = (x, n) => (x >>> n) | (x << (32 - n));
  for (let block = 0; block < data.byteLength; block += 64) {
    const w = Array.from({ length: 16 }, (_, i) => data.getUint32(block + i * 4));
    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i++) {
      if (i > 15) {
        const [x, y] = [w[i - 15], w[i - 2]];
        w[i] = (w[i - 16] + (rotate(x, 7) ^ rotate(x, 18) ^ (x >>> 3)) + w[i - 7] + (rotate(y, 17) ^ rotate(y, 19) ^ (y >>> 10))) | 0;
      }
      const t1 = (h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + ((e & f) ^ (~e & g)) + k[i] + w[i]) | 0;
      const t2 = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [a, b, c, d, e, f, g, h] = [(t1 + t2) | 0, a, b, c, (d + t1) | 0, e, f, g];
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { hash[i] = (hash[i] + v) | 0; });
  }
  return hash.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

/** Stored as "salt:hash", so the PIN does not appear in the state history. */
const hashPin = (pin, salt) => `${salt}:${sha256(`${salt}:${pin}`)}`;

/* ---------- Excel export ---------- */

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

/** Packs text files into an uncompressed ZIP archive, which is all .xlsx needs. */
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
    // Version, UTF-8 names, no compression, fixed date 1980-01-01, checksum and sizes.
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

// Order of the cell formats in styles.xml
const CELL = { text: 0, head: 1, date: 2, time: 3, hours: 4, delta: 5, sumText: 6, sumHours: 7, sumDelta: 8, headText: 9, number: 10 };

const XLSX_COLUMNS = [
  ['week', 8], ['day', 8], ['date', 12], ['start', 9], ['end', 9], ['breaks', 24], ['taken', 16],
  ['deducted', 16], ['net', 12], ['target', 9], ['balance', 12], ['location', 24], ['note', 26],
];

const XLSX_TEXT_COLUMNS = ['breaks', 'location', 'note'];

/** Builds the workbook from rows of cells [value, format, formula]. */
function workbook(sheetName, dateFormat, rows) {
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
    // Excel shows negative times only with the 1904 date system.
    'xl/workbook.xml': `${xml}<workbook xmlns="${main}" xmlns:r="${office}"><workbookPr date1904="1"/><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${xml}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${office}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${xml}<styleSheet xmlns="${main}"><numFmts count="4"><numFmt numFmtId="164" formatCode="${dateFormat}"/><numFmt numFmtId="165" formatCode="hh:mm"/><numFmt numFmtId="166" formatCode="[h]:mm"/><numFmt numFmtId="167" formatCode="&quot;+&quot;[h]:mm;&quot;-&quot;[h]:mm;[h]:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF4"/></patternFill></fill></fills><borders count="2"><border/><border><left/><right/><top style="thin"><color auto="1"/></top><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="11">${[
      xf(0), xf(0, 1, 2, 0, center), xf(164, 0, 0, 0, center), xf(165, 0, 0, 0, center), xf(166, 0, 0, 0, center), xf(167, 0, 0, 0, center),
      xf(0, 1, 0, 1), xf(166, 1, 0, 1, center), xf(167, 1, 0, 1, center), xf(0, 1, 2), xf(0, 0, 0, 0, center),
    ].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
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
    // The buttons do the work, a submit must not close the dialog.
    this._dialog.addEventListener('submit', (e) => e.preventDefault());
    this._dialog.addEventListener('change', (e) => {
      if (e.target.id === 'date') this._openEditor(e.target.value, true, 'work');
    });
  }

  setConfig(config) {
    this._config = { ...DEFAULTS, ...config, attributes: { ...ATTRIBUTES, ...config.attributes } };
    if (!Object.keys(this._config.locations || {}).length) {
      throw new Error('"locations" must contain at least one location.');
    }
    this._config.settings = this._config.settings.map((s) => (typeof s === 'string' ? { entity: s } : s));
    if (!this._config.settings.every((s) => /^input_(number|datetime)\./.test(s.entity))) {
      throw new Error('"settings" supports only input_number and input_datetime entities.');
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
    if (old.locale?.language !== hass.locale?.language) this._render();
    const changed = (id) => old.states[id] !== hass.states[id];
    // A finished or corrected block changes the daily balance, so reload.
    if (changed(c.balance_entity) || changed(c.calendar)) this._load();
    else if ([c.target_entity, c.today_entity, c.today_total_entity, c.today_balance_entity].some(changed)) this._render();
  }

  get _lang() {
    return language(this._hass);
  }

  get _t() {
    return STRINGS[this._lang];
  }

  /** Reads a sensor attribute under its configured name. */
  _attr(entity, key) {
    return this._hass.states[entity]?.attributes?.[this._config.attributes[key]];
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
      if (!work) throw new Error(this._t.calendarMissing(c.calendar));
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
      this._error = err.message || this._t.loadFailed;
    }
    this._render();
  }

  /** Sick leave is an all-day event in the worktime calendar. */
  _isSick(event) {
    return !!event.start.date && (event.summary || '').toLowerCase().includes(this._config.sick_title.toLowerCase());
  }

  _span(event) {
    return {
      uid: event.uid,
      description: event.description,
      from: event.start.date || event.start.dateTime.slice(0, 10),
      // All-day events end on the following day.
      to: event.end.date ? isoDay(addDays(parseDay(event.end.date), -1)) : event.end.dateTime.slice(0, 10),
    };
  }

  /** Why a day has no target. Public holidays and days off do not use up vacation. */
  _offReason(day) {
    const { absent, sick, workdays } = this._data;
    const covers = (list) => list.some((a) => a.from <= day && day <= a.to);
    const weekend = parseDay(day).getDay() % 6 === 0;
    if (!weekend && this._config.free_days.includes(day.slice(5))) return 'free';
    if (!weekend && workdays && !workdays.has(day)) return 'holiday';
    if (covers(sick)) return 'sick';
    if (!weekend && covers(absent)) return 'vacation';
    return null;
  }

  /** Blocks of the today sensor, given in Unix time. A running block has no end. */
  _recordedToday() {
    const { location, start, end } = this._config.attributes;
    return (this._attr(this._config.today_entity, 'blocks') || []).map((b) => ({
      location: b[location],
      start: new Date(b[start] * 1000),
      end: b[end] === null ? new Date() : new Date(b[end] * 1000),
      running: b[end] === null,
    }));
  }

  /**
   * The open block, which is not in the calendar yet: running, or pending while a short interruption may still end.
   * The sensor also lists finished blocks, those come from the calendar.
   */
  _todayBlocks(today, saved) {
    const { states } = this._hass;
    const c = this._config;
    const open = states[c.running_location_entity]?.state;
    const start = (states[c.running_start_entity]?.attributes.timestamp ?? NaN) * 1000;
    return this._recordedToday()
      .filter((b) => isoDay(b.start) === today && (b.running || (b.location === open && +b.start === start)))
      .filter((b) => !saved.some((s) => Math.floor(s.start / 1000) * 1000 === +b.start))
      .map((b) => ({ ...b, pending: !b.running }));
  }

  /** Shows whole weeks, even if they reach into the neighbouring month. */
  _range() {
    const m = this._month;
    return [monday(m), addDays(monday(new Date(m.getFullYear(), m.getMonth() + 1, 0)), 7)];
  }

  /** All days to show, newest first. */
  _days() {
    const { states } = this._hass;
    const c = this._config;
    const today = isoDay(new Date());
    const balance = new Map((this._attr(c.balance_entity, 'days') || []).map((t) => [t[0], t]));
    const targets = new Set(this._attr(c.target_entity, 'target_days') || []);
    const first = [...targets, ...balance.keys()].sort()[0] || today;
    const [start, end] = this._range();
    const days = [];
    for (let d = start; d < end; d = addDays(d, 1)) {
      const day = isoDay(d);
      const reason = this._offReason(day);
      if (day > today && !reason) continue;
      const blocks = this._data.blocks.filter((b) => isoDay(b.start) === day);
      if (day === today) blocks.push(...this._todayBlocks(today, blocks));
      blocks.sort((a, b) => a.start - b.start);
      const weekend = d.getDay() % 6 === 0;
      if (!blocks.length && reason !== 'sick' && (weekend || day < first)) continue;
      const { gross, breaks } = summarize(blocks);
      const entry = balance.get(day);
      let net = entry ? entry[2] : null;
      if (day === today && net === null) {
        net = Math.round(Number(states[c.today_total_entity]?.state || 0) * 60);
      }
      const off = reason || (!blocks.length && !targets.has(day) ? 'free' : null);
      const running = blocks.some((b) => b.running);
      days.push({
        day, date: d, blocks, running, net, off, breaks, weekend,
        today: day === today,
        inMonth: d.getMonth() === this._month.getMonth(),
        // On a running day, gross and net differ only by rounding until a mandatory break is due.
        deducted: net === null || (running && gross <= 360) ? 0 : Math.max(0, gross - net),
        delta: entry ? entry[1] : null,
      });
    }
    return days.reverse();
  }

  _render() {
    if (!this._config || !this._hass) return;
    const t = this._t;
    const title = this._month.toLocaleDateString(this._lang, { month: 'long', year: 'numeric' });
    const now = new Date();
    // Upcoming months show absences that are already entered.
    const last = this._month >= new Date(now.getFullYear() + 1, now.getMonth(), 1);
    const nav = `${this._today()}
      <header>
        <h1>${title}</h1>
        <button class="icon" data-act="prev" aria-label="${t.previousMonth}"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
        <button class="icon" data-act="next" aria-label="${t.nextMonth}" ${last ? 'disabled' : ''}><ha-icon icon="mdi:chevron-right"></ha-icon></button>
        <button class="icon" data-act="export" aria-label="${t.export}" title="${t.export}" disabled><ha-icon icon="mdi:microsoft-excel"></ha-icon></button>
        <button class="icon" data-act="add" aria-label="${t.add}" title="${t.add}"><ha-icon icon="mdi:plus"></ha-icon></button>
        ${this._config.settings.length ? `<button class="icon" data-act="settings" aria-label="${t.settings}" title="${t.settings}"><ha-icon icon="mdi:cog"></ha-icon></button>` : ''}
      </header>`;
    if (this._error || !this._data) {
      this._main.innerHTML = `${nav}<p class="empty" role="status">${esc(this._error || t.loading)}</p>`;
      return;
    }
    const days = this._days();
    const total = (list, key) => list.reduce((s, d) => s + d[key], 0);
    const done = days.filter((d) => d.delta !== null);
    const month = done.filter((d) => d.inMonth);
    const delta = total(month, 'delta');
    const net = total(month, 'net');
    const open = days.some((d) => d.today && d.inMonth && d.delta === null);
    const count = (reason) => days.filter((d) => d.inMonth && !d.weekend && d.off === reason).length;
    const vacation = count('vacation');
    const sick = count('sick');
    const info = [
      t.target(duration(net - delta)) + (open ? t.notCounted : ''),
      vacation && t.vacationDays(vacation),
      sick && t.sickDays(sick),
    ].filter(Boolean).join(' · ');

    const weeks = new Map();
    for (const d of days) {
      const key = isoDay(monday(d.date));
      if (!weeks.has(key)) weeks.set(key, []);
      weeks.get(key).push(d);
    }
    const list = [...weeks.values()].map((week) => {
      const counted = week.filter((d) => d.delta !== null);
      const sums = counted.length
        ? `<span class="net">${duration(total(counted, 'net'))} h</span>${this._delta(total(counted, 'delta'))}` : '';
      return `<section><div class="week"><span class="grow">${t.week} ${isoWeek(week[0].date)}</span>${sums}</div>${week.map((d) => this._row(d)).join('')}</section>`;
    }).join('');
    this._main.innerHTML = `${nav}
      <div class="month"><span class="grow">${t.month}<small>${info}</small></span>
        <span class="net">${duration(net)} h</span>${this._delta(delta)}</div>
      ${days.length ? list : `<p class="empty">${t.noEntries}</p>`}`;
    this._main.querySelector('[data-act=export]').disabled = !days.some((d) => d.inMonth);
  }

  /** Timeline of today, regardless of the month shown. */
  _today() {
    const { states } = this._hass;
    const c = this._config;
    const now = new Date();
    const t = this._t;
    const at = (seconds) => new Date(seconds * 1000);
    const goalTime = this._attr(c.today_entity, 'target_end');
    const blocks = this._recordedToday()
      .filter((b) => isoDay(b.start) === isoDay(now))
      .sort((a, b) => a.start - b.start);
    if (!blocks.length) return '';
    const total = states[c.today_total_entity];
    const net = Math.round(Number(total?.state || 0) * 60);
    const balance = Number(states[c.today_balance_entity]?.state);
    const known = Number.isFinite(balance);
    const delta = known ? Math.round(balance * 60) : 0;
    const target = known ? Math.round((Number(total?.state || 0) - balance) * 60) : 0;
    const running = blocks.some((b) => b.running);
    const goal = running && goalTime ? at(goalTime) : null;

    // Overtime is the last minutes worked beyond the target.
    const segments = [];
    let over = Math.max(0, delta) * 60000;
    for (const b of [...blocks].reverse()) {
      const split = new Date(Math.max(b.start, b.end - over));
      over -= b.end - split;
      if (split < b.end) segments.unshift({ kind: 'over', label: `${t.overtime}, ${b.location}`, from: split, to: b.end });
      if (split > b.start) segments.unshift({ kind: 'work', label: b.location, from: b.start, to: split });
    }
    for (const p of this._attr(c.today_entity, 'breaks') || []) {
      segments.push({ kind: 'pause', label: t.break, from: at(p[c.attributes.start]), to: at(p[c.attributes.end]) });
    }
    if (goal > now) segments.push({ kind: 'rest', label: t.rest, from: now, to: goal });

    const from = new Date(blocks[0].start);
    from.setMinutes(0, 0, 0);
    const to = new Date(Math.max(...segments.map((g) => g.to)));
    to.setMinutes(to.getMinutes() ? 60 : 0, 0, 0);
    const pos = (d) => ((d - from) / (to - from)) * 100;
    const hours = Math.round((to - from) / 3600000);
    const step = hours > 6 ? 2 : 1;
    const ticks = Array.from({ length: Math.floor(hours / step) + 1 }, (_, i) => new Date(from.getTime() + i * step * 3600000));
    const names = { work: t.work, over: t.overtime, pause: t.break, rest: t.rest };
    const legend = Object.entries(names).filter(([kind]) => segments.some((g) => g.kind === kind));

    let info = t.noTarget;
    if (Number(this._attr(c.today_total_entity, 'sick_today')) > 0) info = t.sickToday;
    else if (!known) info = '';
    else if (goal) info = t.of(duration(target)) + t.reachedAt(clock(goal));
    else if (delta < 0) info = t.of(duration(target));
    else if (target > 0) info = t.reached(duration(target));
    const end = delta < 0 ? `<span class="delta open">${t.left(duration(-delta))}</span>` : known ? this._delta(delta) : '';
    return `
      <div class="today">
        <div class="month"><span class="grow">${t.today}<small>${info}</small></span><span class="net">${duration(net)} h</span>${end}</div>
        <div class="bar" role="img" aria-label="${esc(segments.map((g) => `${g.label} ${t.range(clock(g.from), clock(g.to))}`).join(', '))}">
          ${segments.map((g) => `<i class="${g.kind}" style="left:${pos(g.from)}%;width:${pos(g.to) - pos(g.from)}%" title="${esc(g.label)} ${clock(g.from)}–${clock(g.to)}"></i>`).join('')}
          ${now <= to ? `<i class="now" style="left:${pos(now)}%" title="${t.now} ${clock(now)}"></i>` : ''}
        </div>
        <div class="axis" aria-hidden="true">${ticks.map((d) => `<span style="left:${pos(d)}%">${d.getHours()}</span>`).join('')}</div>
        <div class="legend" aria-hidden="true">${legend.map(([kind, name]) => `<span><i class="${kind}"></i>${name}</span>`).join('')}</div>
      </div>`;
  }

  _delta(min) {
    return `<span class="delta ${min > 0 ? 'plus' : min < 0 ? 'minus' : ''}">${signed(min)} h</span>`;
  }

  _weekday(date) {
    return date.toLocaleDateString(this._lang, { weekday: 'short' });
  }

  _row(d) {
    const t = this._t;
    const weekday = this._weekday(d.date);
    const places = [...new Set(d.blocks.map((b) => b.location))];
    const icon = d.blocks.length
      ? this._config.locations[places[0]] || 'mdi:briefcase'
      : OFF_ICONS[d.off] || 'mdi:alert-circle-outline';
    let primary = t[d.off] || t.noTimes;
    let secondary = '';
    let end = '';
    if (d.blocks.length) {
      const last = new Date(Math.max(...d.blocks.map((b) => b.end)));
      primary = `${clock(d.blocks[0].start)} – ${d.running ? t.running : clock(last)}`;
      const parts = [places.map(esc).join(', ')];
      if (d.off) parts.push(t[d.off]);
      if (d.breaks.length) parts.push(t.breaks(d.breaks.map((p) => `${clock(p.from)}–${clock(p.to)}`).join(', ')));
      if (d.deducted) parts.push(d.breaks.length ? t.deducted(d.deducted) : t.deductedBreak(d.deducted));
      secondary = parts.join(' · ');
      end = `<span class="net">${duration(d.net ?? 0)} h</span>`;
    }
    const goal = this._attr(this._config.today_entity, 'target_end');
    if (d.delta !== null) end = `${end || '<span class="net">0:00 h</span>'}${this._delta(d.delta)}`;
    else if (d.running) end += `<span class="delta open">${goal ? t.targetAt(clock(new Date(goal * 1000))) : ''}</span>`;
    else if (d.blocks.some((b) => b.pending)) end += `<span class="delta open">${t.notCountedYet}</span>`;
    return `
      <div class="day${d.inMonth ? '' : ' other'}${d.blocks.length ? '' : ' none'}${d.running ? ' running' : ''}" data-day="${d.day}" role="button" tabindex="0"
        aria-label="${weekday} ${d.date.getDate()}.${d.date.getMonth() + 1}., ${esc(primary)}, ${t.edit}">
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
    } else if (act === 'settings') {
      this._openSettings();
    } else {
      const day = e.target.closest('.day')?.dataset.day;
      if (day) this._openEditor(day);
    }
  }

  /** Saves the month shown as an Excel file. The totals match the card. */
  _export() {
    const t = this._t;
    const days = this._days().filter((d) => d.inMonth).reverse();
    const hours = (min) => [min / 1440, CELL.hours];
    const time = (d) => [(d.getHours() * 60 + d.getMinutes()) / 1440, CELL.time];
    const rows = [XLSX_COLUMNS.map(([name]) => [t.columns[name], XLSX_TEXT_COLUMNS.includes(name) ? CELL.headText : CELL.head])];
    for (const d of days) {
      const worked = d.blocks.length > 0;
      const counted = d.delta !== null;
      const pause = d.breaks.reduce((sum, p) => sum + (p.to - p.from) / 60000, 0);
      rows.push([
        [isoWeek(d.date), CELL.number],
        [this._weekday(d.date), CELL.number],
        [(Date.UTC(d.date.getFullYear(), d.date.getMonth(), d.date.getDate()) - Date.UTC(1904, 0, 1)) / 86400000, CELL.date],
        worked && time(d.blocks[0].start),
        worked && !d.running && time(new Date(Math.max(...d.blocks.map((b) => b.end)))),
        d.breaks.length > 0 && [d.breaks.map((p) => `${clock(p.from)}–${clock(p.to)}`).join(', '), CELL.text],
        worked && counted && hours(Math.round(pause)),
        worked && counted && hours(d.deducted),
        counted && hours(d.net),
        counted && hours(d.net - d.delta),
        counted && [d.delta / 1440, CELL.delta],
        worked && [[...new Set(d.blocks.map((b) => b.location))].join(', '), CELL.text],
        [counted || !worked ? t[d.off] || (worked ? '' : t.noTimes) : [t[d.off], d.running ? t.runningNotCounted : t.notCountedYet].filter(Boolean).join(', '), CELL.text],
      ]);
    }
    const last = rows.length;
    const sum = (column, style) => [
      rows.slice(1).reduce((total, row) => total + (row[column] ? row[column][0] : 0), 0), style,
      `SUM(${String.fromCharCode(65 + column)}2:${String.fromCharCode(65 + column)}${last})`,
    ];
    rows.push(XLSX_COLUMNS.map((_, i) => {
      if (i === 0) return [t.total, CELL.sumText];
      if (i === 10) return sum(i, CELL.sumDelta);
      return i >= 6 && i <= 9 ? sum(i, CELL.sumHours) : ['', CELL.sumText];
    }));
    const count = (reason) => days.filter((d) => !d.weekend && d.off === reason).length;
    rows.push([], [[t.vacationTotal, CELL.text], null, [count('vacation'), CELL.number]], [[t.sickTotal, CELL.text], null, [count('sick'), CELL.number]]);

    const link = document.createElement('a');
    link.href = URL.createObjectURL(workbook(this._month.toLocaleDateString(this._lang, { month: 'long', year: 'numeric' }), t.dateFormat, rows));
    link.download = `${this._config.title || t.title}_${isoDay(this._month).slice(0, 7)}.xlsx`;
    this.shadowRoot.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }

  /* ---------- Editing ---------- */

  async _openEditor(day, pickDate = false, mode = null) {
    if (!day) return;
    const t = this._t;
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
    if (day === today) blocks.push(...this._todayBlocks(today, blocks));
    blocks.sort((a, b) => a.start - b.start);
    this._edit = { day, blocks, sick, entries: toEntries(blocks) };
    const heading = date.toLocaleDateString(this._lang, { weekday: 'long', day: 'numeric', month: 'long' });
    this._dialog.innerHTML = `
      <form method="dialog">
        <h2>${pickDate ? t.add : heading}</h2>
        <div class="tabs"><button type="button" data-act="tab" data-mode="work">${t.worktime}</button><button type="button" data-act="tab" data-mode="sick">${t.sick}</button></div>
        <div class="work">
        ${pickDate ? `<label class="field">${t.day}<input id="date" type="date" value="${day}" max="${today}"></label>` : ''}
        <div class="entries"></div>
        <button type="button" class="text" data-act="new"><ha-icon icon="mdi:plus"></ha-icon>${t.addBlock}</button>
        <p class="hint">${t.breakHint}</p>
        </div>
        <div class="sick">
          <div class="times">
            <label class="field">${t.firstDay}<input id="sick-from" type="date" value="${sick?.from || day}"></label>
            <label class="field">${t.lastDay}<input id="sick-to" type="date" value="${sick?.to || day}"></label>
            ${sick ? `<button type="button" class="icon" data-act="remove-sick" aria-label="${t.deleteSick}" title="${t.deleteSick}"><ha-icon icon="mdi:delete"></ha-icon></button>` : ''}
          </div>
          <p class="hint">${t.sickHint}</p>
        </div>
        <p class="error" role="alert"></p>
        <div class="actions"><button type="button" class="text" data-act="cancel">${t.cancel}</button>
          <button type="button" class="primary" data-act="save">${t.save}</button></div>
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
    const t = this._t;
    const known = Object.keys(this._config.locations);
    const open = entry.running || entry.pending;
    const names = known.includes(entry.location) ? known : [entry.location, ...known];
    this._dialog.querySelector('.entries').insertAdjacentHTML('beforeend', `
      <fieldset data-index="${i}">
        <div class="line"><select aria-label="${t.location}" ${open ? 'disabled' : ''}>${names.map((n) => `<option ${n === entry.location ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          ${open ? '' : `<button type="button" class="icon" data-act="remove" aria-label="${t.deleteBlock}" title="${t.deleteBlock}"><ha-icon icon="mdi:delete"></ha-icon></button>`}</div>
        <div class="times">
          <label class="field">${t.start}<input type="time" class="from" value="${entry.start ? inputTime(entry.start) : ''}"></label>
          ${open ? `<span class="field">${t.end}<span class="runs">${entry.running ? t.stillRunning : clock(entry.end)}</span></span>`
      : `<label class="field">${t.end}<input type="time" class="to" value="${entry.end ? inputTime(entry.end) : ''}"></label>`}
        </div>
        <div class="breaks">${entry.breaks.map((p) => this._breakRow(p)).join('')}</div>
        <button type="button" class="text" data-act="break"><ha-icon icon="mdi:coffee"></ha-icon>${t.addBreak}</button>
      </fieldset>`);
  }

  _breakRow(p) {
    const t = this._t;
    return `
      <div class="times break">
        <label class="field">${t.breakFrom}<input type="time" class="from" value="${p ? inputTime(p.from) : ''}"></label>
        <label class="field">${t.breakTo}<input type="time" class="to" value="${p ? inputTime(p.to) : ''}"></label>
        <button type="button" class="icon" data-act="remove-break" aria-label="${t.deleteBreak}" title="${t.deleteBreak}"><ha-icon icon="mdi:close"></ha-icon></button>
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
      // Deleted only on save, until then it can be undone.
      const removed = !this._edit.sickRemoved;
      this._edit.sickRemoved = removed;
      this._dialog.querySelectorAll('.sick input').forEach((el) => { el.disabled = removed; });
      this._toggleRemove(button, removed, this._t.deleteSick);
    }
    if (act === 'save') this._save(button);
    if (act === 'unlock') this._unlock();
    if (act === 'change-pin') this._showPinForm(true);
    if (act === 'set-pin') this._run(button, () => this._setPin());
    if (act === 'save-settings') this._run(button, () => this._saveSettings());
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
      // Deleted only on save, until then it can be undone.
      entry.removed = !entry.removed;
      row.classList.toggle('removed', entry.removed);
      row.querySelectorAll('input, select, button').forEach((el) => { el.disabled = entry.removed && el !== button; });
      this._toggleRemove(button, entry.removed, this._t.deleteBlock);
    }
  }

  _toggleRemove(button, removed, text) {
    const label = removed ? this._t.undoDelete : text;
    button.setAttribute('aria-label', label);
    button.title = label;
    button.querySelector('ha-icon').setAttribute('icon', removed ? 'mdi:undo' : 'mdi:delete');
  }

  async _sickChanges() {
    const { sick, sickRemoved } = this._edit;
    if (sickRemoved) return [{ type: 'delete', block: sick }];
    const from = this._dialog.querySelector('#sick-from').value;
    const to = this._dialog.querySelector('#sick-to').value;
    if (!from || !to) throw new Error(this._t.needSickDays);
    if (to < from) throw new Error(this._t.sickOrder);
    if (sick && sick.from === from && sick.to === to) return [];
    const events = await this._events(this._config.calendar, parseDay(from), addDays(parseDay(to), 1));
    const others = (events || []).filter((e) => this._isSick(e) && e.uid !== sick?.uid).map((e) => this._span(e));
    if (others.some((e) => e.from <= to && e.to >= from)) throw new Error(this._t.sickOverlap);
    return [{ type: sick ? 'update' : 'create', block: sick, allDay: true, start: from, end: isoDay(addDays(parseDay(to), 1)), location: this._config.sick_title }];
  }

  /** Reads the form and returns the changes needed. Throws on invalid times. */
  _changes() {
    const { entries, day, blocks } = this._edit;
    const now = new Date();
    // Unchanged times keep their seconds, and their day for blocks past midnight.
    const known = blocks.flatMap((b) => (b.running ? [b.start] : [b.start, b.end]));
    const time = (value) => known.find((k) => inputTime(k) === value) || new Date(`${day}T${value}:00`);
    const upserts = [];
    const deletes = [];
    const spans = [];
    this._dialog.querySelectorAll('fieldset').forEach((row) => {
      const entry = entries[row.dataset.index];
      const saved = entry.blocks.filter((b) => !b.running && !b.pending);
      const open = entry.running || entry.pending;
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
      if (!from || (!open && !to)) throw new Error(this._t.needTimes);
      if (pauses.some(([a, b]) => !a || !b)) throw new Error(this._t.needBreakTimes);
      const start = time(from);
      const end = entry.running ? now : entry.pending ? entry.end : time(to);
      if (end <= start) throw new Error(this._t.endOrder);
      if (end > now) throw new Error(this._t.future);
      // Breaks split the entry into separate blocks.
      const parts = [];
      let begin = start;
      for (const [a, b] of pauses.map((p) => p.map(time)).sort((x, y) => x[0] - y[0])) {
        if (b <= a) throw new Error(this._t.breakOrder);
        if (a <= begin || b >= end) throw new Error(this._t.breakOutside);
        parts.push({ start: begin, end: a });
        begin = b;
      }
      parts.push({ start: begin, end });
      spans.push({ start, end });
      const location = row.querySelector('select').value;
      if (open) {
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
    if (spans.some((s, i) => i && s.start < spans[i - 1].end)) throw new Error(this._t.blockOverlap);
    // Write first, then delete, so no time is lost if saving is interrupted.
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
        // Recalculates right away. Only admins may fire events, for others the sensors update on their own schedule.
        if (this._hass.user?.is_admin) await this._hass.callApi('POST', `events/${this._config.refresh_event}`, {}).catch(() => {});
        await this._load();
      }
    } catch (err) {
      error.textContent = err.message || this._t.saveFailed;
    }
    button.disabled = false;
  }

  /* ---------- Settings ---------- */

  _showDialog(title, body, action, label) {
    this._dialog.innerHTML = `
      <form method="dialog" novalidate>
        <h2>${title}</h2>
        ${body}
        <p class="error" role="alert"></p>
        <div class="actions"><button type="button" class="text" data-act="cancel">${this._t.cancel}</button>
          ${action ? `<button type="submit" class="primary" data-act="${action}">${label}</button>` : ''}</div>
      </form>`;
    if (!this._dialog.open) this._dialog.showModal();
    this._dialog.querySelector('input')?.focus();
  }

  _dialogError(text) {
    this._dialog.querySelector('.error').textContent = text;
  }

  /** Runs a dialog action and shows its error. */
  async _run(button, action) {
    this._dialogError('');
    button.disabled = true;
    try {
      await action();
    } catch (err) {
      this._dialogError(err.message || this._t.saveFailed);
    }
    button.disabled = false;
  }

  _pinField(id, label) {
    return `<label class="field">${label}<input id="${id}" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label>`;
  }

  /** The PIN hides the settings in this card only. It does not protect the entities themselves. */
  _openSettings() {
    const t = this._t;
    const id = this._config.settings_pin_entity;
    if (!id) {
      this._showSettings();
      return;
    }
    const pin = this._hass.states[id]?.state;
    if (pin === undefined || pin === 'unavailable') {
      this._showDialog(t.settings, '');
      this._dialogError(t.entityMissing(id));
    } else if (pin === '' || pin === 'unknown') {
      this._showPinForm(false);
    } else {
      this._showDialog(t.settings, this._pinField('pin', t.pin), 'unlock', t.unlock);
    }
  }

  _unlock() {
    const input = this._dialog.querySelector('#pin');
    const stored = this._hass.states[this._config.settings_pin_entity]?.state || '';
    if (hashPin(input.value, stored.split(':')[0]) === stored) {
      this._showSettings();
      return;
    }
    input.value = '';
    input.focus();
    this._dialogError(this._t.wrongPin);
  }

  _showPinForm(change) {
    const t = this._t;
    this._showDialog(change ? t.changePin : t.setPin, `<p class="hint">${t.pinHint}</p>
      <div class="times">${this._pinField('new-pin', t.newPin)}${this._pinField('repeat-pin', t.repeatPin)}</div>`, 'set-pin', t.save);
  }

  async _setPin() {
    const [pin, repeat] = ['#new-pin', '#repeat-pin'].map((id) => this._dialog.querySelector(id).value);
    if (!/^\d{4,8}$/.test(pin)) throw new Error(this._t.pinFormat);
    if (pin !== repeat) throw new Error(this._t.pinMismatch);
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
    await this._hass.callService('input_text', 'set_value', { value: hashPin(pin, salt) }, { entity_id: this._config.settings_pin_entity });
    this._showSettings();
  }

  _showSettings() {
    const t = this._t;
    const rows = this._config.settings.map(({ entity, name }, i) => {
      const state = this._hass.states[entity];
      const a = state?.attributes || {};
      const label = esc(name || a.friendly_name || entity);
      if (!state || state.state === 'unavailable') return `<p class="hint">${label}: ${t.entityMissing(esc(entity))}</p>`;
      let input;
      if (entity.startsWith('input_number.')) {
        input = `type="number" inputmode="decimal" min="${a.min}" max="${a.max}" step="${a.step}" value="${Number(state.state)}"`;
      } else {
        const type = a.has_date && a.has_time ? 'datetime-local' : a.has_date ? 'date' : 'time';
        input = `type="${type}" value="${esc(state.state.replace(' ', 'T').replace(/(\d\d:\d\d):\d\d$/, '$1'))}"`;
      }
      return `<label class="field setting">${label}${a.unit_of_measurement ? ` (${esc(a.unit_of_measurement)})` : ''}<input data-setting="${i}" ${input} required></label>`;
    }).join('');
    const changePin = this._config.settings_pin_entity
      ? `<button type="button" class="text" data-act="change-pin"><ha-icon icon="mdi:lock-reset"></ha-icon>${t.changePin}</button>` : '';
    this._showDialog(t.settings, rows + changePin, 'save-settings', t.save);
  }

  async _saveSettings() {
    const changed = [...this._dialog.querySelectorAll('[data-setting]')].filter((el) => el.value !== el.defaultValue || !el.validity.valid);
    const setting = (el) => this._config.settings[el.dataset.setting];
    for (const el of changed) {
      const { entity, name } = setting(el);
      if (!el.validity.valid) throw new Error(this._t.invalidValue(name || this._hass.states[entity].attributes.friendly_name || entity));
    }
    for (const el of changed) {
      const { entity } = setting(el);
      if (el.type === 'number') {
        await this._hass.callService('input_number', 'set_value', { value: Number(el.value) }, { entity_id: entity });
      } else {
        const key = { date: 'date', time: 'time', 'datetime-local': 'datetime' }[el.type];
        await this._hass.callService('input_datetime', 'set_datetime', { [key]: el.value.replace('T', ' ') }, { entity_id: entity });
      }
    }
    this._dialog.close();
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
i.work { background:var(--worktime-work-color,#187a3a); }
i.over { background:var(--worktime-overtime-color,#f07800); }
i.pause { background:repeating-linear-gradient(135deg, color-mix(in srgb, var(--primary-text-color) 38%, transparent) 0 2px, transparent 2px 6px); }
i.rest { background:color-mix(in srgb, var(--worktime-work-color,#187a3a) 24%, transparent); }
:host([dark]) i.rest { background:color-mix(in srgb, var(--worktime-work-color,#187a3a) 48%, transparent); }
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
.net, .delta { text-align:right; white-space:nowrap; flex:none; }
.net { min-width:62px; }
.delta { min-width:68px; font-weight:500; }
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
  .net { min-width:58px; } .delta { min-width:64px; }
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
.work > .field, .setting { margin-bottom:12px; }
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

/* ---------- Time account ---------- */

const DAY_MS = 86400000;
/** Day number, independent of daylight saving time. */
const dayNumber = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;
const firstOfMonth = (d, months = 0) => new Date(d.getFullYear(), d.getMonth() + months, 1);

/** Shows the running balance with its history and the plus or minus per week or month. */
class WorktimeAccountCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._range = 'quarter';
    this._width = 0;
    this.shadowRoot.innerHTML = `<style>${ACCOUNT_STYLE}</style><ha-card><div id="main"></div></ha-card>`;
    this._main = this.shadowRoot.querySelector('#main');
    this._main.addEventListener('click', (e) => {
      const range = e.target.closest('[data-range]')?.dataset.range;
      if (!range) return;
      this._range = range;
      this._render();
      this._main.querySelector(`[data-range=${range}]`).focus();
    });
    this._main.addEventListener('pointermove', (e) => this._hover(e));
    this._main.addEventListener('pointerdown', (e) => this._hover(e));
    this._main.addEventListener('pointerleave', () => this._hover(null));
    this._observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      if (width === this._width) return;
      this._width = width;
      this._render();
    });
  }

  connectedCallback() {
    this._observer.observe(this._main);
  }

  disconnectedCallback() {
    this._observer.disconnect();
  }

  setConfig(config) {
    this._config = { balance_entity: DEFAULTS.balance_entity, start_balance_entity: '', day_length_entity: '', limit: null, ...config, attributes: { ...ATTRIBUTES, ...config.attributes } };
    this._render();
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    this.toggleAttribute('dark', !!hass.themes?.darkMode);
    const { balance_entity: balance, start_balance_entity: start, day_length_entity: length } = this._config || {};
    const today = isoDay(new Date());
    if (old && old.states[balance] === hass.states[balance] && old.states[start] === hass.states[start]
      && old.states[length] === hass.states[length]
      && language(old) === language(hass) && today === this._today) return;
    this._today = today;
    this._render();
  }

  getCardSize() {
    return 8;
  }

  getGridOptions() {
    return { columns: 'full', min_columns: 6 };
  }

  static getStubConfig() {
    return { balance_entity: DEFAULTS.balance_entity };
  }

  /** Balance after each counted day, in minutes. */
  _days() {
    const c = this._config;
    let balance = Math.round((Number(this._hass.states[c.start_balance_entity]?.state) || 0) * 60);
    this._start = balance;
    return [...(this._hass.states[c.balance_entity]?.attributes[c.attributes.days] || [])]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([day, delta]) => ({ day, delta, date: parseDay(day), x: dayNumber(parseDay(day)), balance: balance += delta }));
  }

  /** Balance as workdays plus the remaining time, null without a day length or below one day. */
  _inDays(minutes, t) {
    const length = Math.round((Number(this._hass.states[this._config.day_length_entity]?.state) || 0) * 60);
    if (length <= 0 || Math.abs(minutes) < length) return null;
    const rest = Math.abs(minutes) % length;
    return `${minutes < 0 ? '−' : '+'}${t.days(Math.floor(Math.abs(minutes) / length))}${rest ? ` ${duration(rest)} h` : ''}`;
  }

  /** First and last day shown and the periods for the bars. */
  _periods(days) {
    const now = new Date();
    const first = days[0].date;
    const wanted = { quarter: addDays(now, -90), year: addDays(now, -364), all: first }[this._range];
    let from = monday(first > wanted ? first : wanted);
    // Weeks need room for a line, so show at least four.
    if (dayNumber(monday(now)) - dayNumber(from) < 21) from = addDays(monday(now), -21);
    const weekly = dayNumber(now) - dayNumber(from) <= 98;
    const next = weekly ? (d) => addDays(d, 7) : (d) => firstOfMonth(d, 1);
    const periods = [];
    for (let d = weekly ? from : firstOfMonth(from); d <= now; d = next(d)) {
      const [start, end] = [dayNumber(d), dayNumber(next(d))];
      const list = days.filter((x) => x.x >= start && x.x < end);
      periods.push({ date: d, start, end, sum: list.length ? list.reduce((s, x) => s + x.delta, 0) : null });
    }
    return { weekly, periods };
  }

  _render() {
    if (!this._config || !this._hass || !this._width) return;
    const lang = language(this._hass);
    const t = STRINGS[lang];
    const title = esc(this._config.title || t.account);
    this._chart = null;
    if (!this._hass.states[this._config.balance_entity]) {
      this._main.innerHTML = `<p class="label">${title}</p><p>${t.entityMissing(esc(this._config.balance_entity))}</p>`;
      return;
    }
    const days = this._days();
    const now = new Date();
    const sum = (from) => days.filter((d) => d.day >= isoDay(from)).reduce((s, d) => s + d.delta, 0);
    const total = days.at(-1)?.balance ?? this._start;
    const inDays = this._inDays(total, t);
    const head = `
      <div class="head">
        <div><span class="label">${title}${inDays ? ` (${signed(total)} h)` : ''}</span><b class="total">${inDays || `${signed(total)} h`}</b></div>
        <div><span class="label">${t.thisWeek}</span><b>${signed(sum(monday(now)))} h</b></div>
        <div><span class="label">${t.thisMonth}</span><b>${signed(sum(firstOfMonth(now)))} h</b></div>
        ${days.length ? `<div class="ranges">${Object.entries(t.ranges).map(([key, name]) => `<button data-range="${key}" aria-pressed="${key === this._range}">${name}</button>`).join('')}</div>` : ''}
      </div>`;
    this._main.innerHTML = head + (days.length ? this._draw(days, t, lang) : `<p class="label">${t.noBalance}</p>`);
  }

  _draw(days, t, lang) {
    const W = this._width;
    const { weekly, periods } = this._periods(days);
    const left = 36;
    const right = W - 56;
    const [x0, x1] = [periods[0].start, periods.at(-1).end];
    const x = (n) => left + ((n - x0) / (x1 - x0)) * (right - left);
    // A point marks the end of its day.
    const shown = days.filter((d) => d.x >= x0);
    const before = days.filter((d) => d.x < x0).at(-1)?.balance ?? this._start;
    const begin = Math.max(x0, days[0].x);
    const points = [[begin, before], ...shown.map((d) => [d.x + 1, d.balance])];

    // Upper panel: balance
    const [top, bottom] = [28, 188];
    const values = points.map((p) => p[1]);
    const limit = this._config.limit === null ? null : Number(this._config.limit) * 60;
    if (limit !== null) values.push(limit);
    let [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
    const step = [15, 30, 60, 120, 240, 300, 600, 1200, 3000, 6000].find((s) => (high - low) / s <= 4) || 12000;
    low = Math.floor(low / step) * step;
    high = Math.max(Math.ceil(high / step) * step, low + step);
    const y = (v) => top + ((high - v) / (high - low)) * (bottom - top);
    const hours = (v) => (v / 60).toLocaleString(lang).replace('-', '−');
    let grid = '';
    for (let v = low; v <= high; v += step) {
      grid += `<line class="${v ? 'grid' : 'zero'}" x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}"/>
        <text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${hours(v)}</text>`;
    }
    const mark = limit === null ? '' : `<line class="limit" x1="${left}" x2="${right}" y1="${y(limit)}" y2="${y(limit)}"/>
        <text class="strong" x="${right}" y="${y(limit) - 6}" text-anchor="end">${limit > 0 ? '+' : ''}${hours(limit)} h</text>`;
    const line = points.map(([a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(' ');
    const [endX, endY] = [x(points.at(-1)[0]), y(points.at(-1)[1])];

    // Lower panel: plus and minus per period
    const sums = periods.map((p) => p.sum || 0);
    const [plus, minus] = [Math.max(0, ...sums), Math.max(0, ...sums.map((v) => -v))];
    const scale = 56 / (plus + minus || 1);
    const zero = 252 + plus * scale;
    const base = zero + minus * scale + 18;
    const slot = x(periods[0].end) - x(periods[0].start);
    const bars = periods.filter((p) => p.sum !== null).map((p) => {
      const [a, w] = [x(p.start) + 1, Math.max(2, x(p.end) - x(p.start) - 2)];
      const h = Math.max(p.sum ? 2 : 0, Math.abs(p.sum) * scale);
      const label = slot >= 36 ? `<text class="value" x="${a + w / 2}" y="${p.sum < 0 ? zero + h + 13 : zero - h - 4}" text-anchor="middle">${signed(p.sum)}</text>` : '';
      return `<rect class="${p.sum < 0 ? 'minus' : 'plus'}" x="${a}" y="${p.sum < 0 ? zero : zero - h}" width="${w}" height="${h}" rx="${Math.min(3, h / 2)}"/>${label}`;
    }).join('');
    const month = (d) => d.toLocaleDateString(lang, { month: 'short' });
    let ticks;
    if (weekly && periods.length <= 6) {
      ticks = periods.map((p) => [(x(p.start) + x(p.end)) / 2, t.shortWeek(isoWeek(p.date)), 'middle']);
    } else if (weekly) {
      ticks = [];
      for (let d = firstOfMonth(periods[0].date, 1); dayNumber(d) < x1 - 7; d = firstOfMonth(d, 1)) ticks.push([x(dayNumber(d)), month(d), 'start']);
    } else {
      const every = Math.ceil(36 / slot);
      ticks = periods.map((p) => [(x(p.start) + x(p.end)) / 2, month(p.date), 'middle']).filter((_, i) => (periods.length - 1 - i) % every === 0);
    }
    const last = days.at(-1);
    this._chart = { points: shown, periods, weekly, x, y, x0, x1, left, right, split: bottom + 16 };
    return `
      <div class="chart">
        <svg width="${W}" height="${base + 20}" role="img" aria-label="${t.accountInfo(signed(last.balance), last.date.toLocaleDateString(lang))}">
          <text x="0" y="12">${t.balanceHours}</text>${grid}${mark}
          <polygon class="area" points="${x(points[0][0])},${y(0)} ${line} ${endX},${y(0)}"/>
          <polyline class="line" points="${line}"/>
          <circle class="dot" cx="${endX}" cy="${endY}" r="5"/>
          <text class="strong" x="${endX + 9}" y="${endY + 4}">${signed(last.balance)}</text>
          <text x="0" y="222">${weekly ? t.perWeek : t.perMonth}</text>
          <line class="zero" x1="${left}" x2="${right}" y1="${zero}" y2="${zero}"/>${bars}
          ${ticks.map(([a, text, anchor]) => `<text x="${a}" y="${base + 14}" text-anchor="${anchor}">${text}</text>`).join('')}
          <g class="cursor" hidden><line y1="${top}" y2="${bottom}"/><circle class="dot" r="4"/></g>
        </svg>
        <div class="tip" hidden></div>
      </div>`;
  }

  /** Shows the values of the day or period under the pointer. */
  _hover(e) {
    const c = this._chart;
    if (!c) return;
    const tip = this._main.querySelector('.tip');
    const cursor = this._main.querySelector('.cursor');
    const box = this._main.querySelector('svg').getBoundingClientRect();
    const [px, py] = e ? [e.clientX - box.left, e.clientY - box.top] : [-1, -1];
    const n = c.x0 + ((px - c.left) / (c.right - c.left)) * (c.x1 - c.x0);
    const inside = py >= 0 && py <= box.height && n >= c.x0 && n <= c.x1;
    const upper = py < c.split;
    const period = inside && !upper && c.periods.find((p) => n >= p.start && n < p.end && p.sum !== null);
    const point = inside && upper && c.points.length
      && c.points.reduce((a, b) => (Math.abs(b.x + 1 - n) < Math.abs(a.x + 1 - n) ? b : a));
    tip.hidden = !period && !point;
    cursor.toggleAttribute('hidden', !point);
    if (tip.hidden) return;
    const lang = language(this._hass);
    const t = STRINGS[lang];
    let at;
    if (point) {
      at = c.x(point.x + 1);
      cursor.querySelector('line').setAttribute('transform', `translate(${at} 0)`);
      cursor.querySelector('circle').setAttribute('cx', at);
      cursor.querySelector('circle').setAttribute('cy', c.y(point.balance));
      tip.innerHTML = `<b>${signed(point.balance)} h</b>${point.date.toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'long' })}, ${signed(point.delta)} h`;
    } else {
      at = (c.x(period.start) + c.x(period.end)) / 2;
      tip.innerHTML = `<b>${signed(period.sum)} h</b>${c.weekly ? `${t.week} ${isoWeek(period.date)}` : period.date.toLocaleDateString(lang, { month: 'long', year: 'numeric' })}`;
    }
    tip.style.top = `${point ? 20 : c.split + 8}px`;
    const room = box.width - tip.offsetWidth;
    tip.style.left = `${Math.max(0, Math.min(room, at + 12 > room ? at - tip.offsetWidth - 12 : at + 12))}px`;
  }
}

const ACCOUNT_STYLE = `
:host { display:block; --plus:var(--worktime-work-color,#187a3a); --minus:var(--worktime-minus-color,#e8702a); }
:host([dark]) { --plus:var(--worktime-work-color,#2f9e58); --minus:var(--worktime-minus-color,#dd6a30); }
ha-card { padding:16px; font-size:var(--ha-font-size-m,14px); line-height:20px; color:var(--primary-text-color); font-variant-numeric:tabular-nums; }
[hidden] { display:none !important; }
p { margin:0; }
.head { display:flex; flex-wrap:wrap; align-items:flex-end; gap:8px 24px; margin-bottom:16px; }
.head b { display:block; font-size:var(--ha-font-size-l,16px); line-height:24px; font-weight:500; }
.head .total { font-size:32px; line-height:40px; }
.label { display:block; font-size:12px; line-height:16px; color:var(--secondary-text-color); }
.ranges { display:flex; gap:4px; padding:4px; margin-left:auto; border-radius:20px; background:color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
.ranges button { font:inherit; font-size:12px; min-height:32px; padding:0 12px; border:0; border-radius:16px; cursor:pointer; background:none; color:var(--secondary-text-color); }
.ranges button[aria-pressed=true] { background:color-mix(in srgb, var(--primary-color) 18%, transparent); color:var(--primary-text-color); }
:focus-visible { outline:2px solid var(--primary-color); outline-offset:-2px; }
.chart { position:relative; touch-action:pan-y; }
svg { display:block; }
text { font-family:inherit; font-size:12px; fill:var(--secondary-text-color); }
.value { font-size:11px; }
.strong { font-weight:500; fill:var(--primary-text-color); }
.grid { stroke:var(--primary-text-color); stroke-opacity:.09; }
.zero { stroke:var(--primary-text-color); stroke-opacity:.4; }
.limit { stroke:var(--error-color,#db4437); stroke-width:1.5; stroke-dasharray:6 4; }
.area { fill:var(--plus); fill-opacity:.12; }
.line { fill:none; stroke:var(--plus); stroke-width:2; stroke-linejoin:round; }
.dot { fill:var(--plus); stroke:var(--ha-card-background,var(--card-background-color,#fff)); stroke-width:2; }
.cursor line { stroke:var(--secondary-text-color); stroke-opacity:.6; }
rect.plus { fill:var(--plus); }
rect.minus { fill:var(--minus); }
.tip { position:absolute; pointer-events:none; padding:6px 10px; border-radius:8px; white-space:nowrap; font-size:12px; line-height:16px; color:var(--secondary-text-color);
  background:var(--ha-card-background,var(--card-background-color,#fff)); border:1px solid var(--divider-color); box-shadow:0 2px 8px rgba(0,0,0,.2); }
.tip b { display:block; font-size:14px; line-height:20px; font-weight:500; color:var(--primary-text-color); }
`;

if (!customElements.get('worktime-account-card')) customElements.define('worktime-account-card', WorktimeAccountCard);
if (!customElements.get('worktime-card')) customElements.define('worktime-card', WorktimeCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'worktime-card', name: 'Worktime Card', description: `Working hours with daily, weekly and monthly balance (v${VERSION})` });
window.customCards.push({ type: 'worktime-account-card', name: 'Worktime Account Card', description: `Time account with its history (v${VERSION})` });
