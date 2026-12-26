/**
 * BamBuddy Drucker Card
 * Dashboard-Karte für 3D-Drucker aus der Integration "BamBuddy" für Home Assistant.
 * https://github.com/Sierra0098/bambuddy-printer-card
 * Inoffizielles Projekt, keine Verbindung zu Bambu Lab oder BamBuddy. Lizenz: MIT
 */
const VERSION = "0.3.2";
const CARD = "bambuddy-drucker-card";
const EDITOR = "bambuddy-drucker-card-editor";
const PLATFORM = "bambuddy";
const CAMERA_SECONDS = 10;
const CONFIRM_SECONDS = 4;

const COLORS = {
  green: "#43a047",
  orange: "#f08a1d",
  red: "#c4282b",
  blue: "#5b6bd6",
  purple: "#8e6bbf",
  teal: "#00897b",
};
const DEFAULT_COLOR = [91, 107, 214];

const TEXTS = {
  de: {
    title: "3D-Drucker",
    ready: "Bereit",
    preparing: "Vorbereitung",
    printing: "Druckt",
    paused: "Pausiert",
    finished: "Fertig",
    failed: "Fehler",
    offline: "Nicht erreichbar",
    offlineHint: "Der Drucker ist aus oder nicht verbunden",
    clearPlateHint: "Bitte die Druckplatte leeren",
    last: (name) => `Zuletzt: ${name}`,
    noPrint: "Kein Druck aktiv",
    doneIn: (d) => `Fertig in ${d}`,
    doneOn: (day, d) => `${day}, in ${d}`,
    left: (d) => `Noch ${d}`,
    calculating: "Restzeit wird berechnet",
    clock: (at) => `${at} Uhr`,
    tomorrow: "Morgen",
    steps: ["Vorbereiten", "Drucken", "Fertig", "Platte frei"],
    layer: "Schicht",
    nozzle: "Düse",
    bed: "Bett",
    empty: "Leer",
    pause: "Pause",
    resume: "Weiter",
    stop: "Stopp",
    plate: "Platte frei",
    sure: "Wirklich?",
    light: "Licht",
    web: "BamBuddy",
    camera: "Kamera",
    problems: (n) => (n === 1 ? "1 Fehlermeldung am Drucker" : `${n} Fehlermeldungen am Drucker`),
    maintenance: (n) => (n === 1 ? "1 Wartung fällig" : `${n} Wartungen fällig`),
    close: "Schließen",
    details: "Details öffnen",
    missing: "Kein Drucker gefunden. Bitte die Integration „BamBuddy“ einrichten.",
    editor: {
      layout: "Darstellung",
      popup: "Klein: Kachel für die Übersicht",
      full: "Groß: alle Details, auch für ein eigenes Popup",
      border: "Äußeren Rand anzeigen",
      link_local_only: "Link zu BamBuddy nur im Heimnetz zeigen",
      link_local_hint: "Heimnetz heißt: Home Assistant ist über seine interne Adresse geöffnet.",
      colors: "Farben",
      multi: "Bunt",
      single: "Einfarbig",
      color: "Farbe",
      entity: "Druckstatus-Sensor (leer = automatisch)",
      tap_action: "Beim Antippen (Standard = eingebautes Popup)",
      hash: "Link zum eingebauten Popup, z. B. #drucker-karte",
    },
  },
  en: {
    title: "3D printer",
    ready: "Ready",
    preparing: "Preparing",
    printing: "Printing",
    paused: "Paused",
    finished: "Finished",
    failed: "Failed",
    offline: "Unavailable",
    offlineHint: "The printer is off or not connected",
    clearPlateHint: "Please clear the build plate",
    last: (name) => `Last: ${name}`,
    noPrint: "No active print",
    doneIn: (d) => `Done in ${d}`,
    doneOn: (day, d) => `${day}, in ${d}`,
    left: (d) => `${d} left`,
    calculating: "Calculating time left",
    clock: (at) => at,
    tomorrow: "Tomorrow",
    steps: ["Prepare", "Print", "Done", "Cleared"],
    layer: "Layer",
    nozzle: "Nozzle",
    bed: "Bed",
    empty: "Empty",
    pause: "Pause",
    resume: "Resume",
    stop: "Stop",
    plate: "Cleared",
    sure: "Sure?",
    light: "Light",
    web: "BamBuddy",
    camera: "Camera",
    problems: (n) => (n === 1 ? "1 printer error" : `${n} printer errors`),
    maintenance: (n) => (n === 1 ? "1 maintenance task due" : `${n} maintenance tasks due`),
    close: "Close",
    details: "Open details",
    missing: "No printer found. Please set up the “BamBuddy” integration.",
    editor: {
      layout: "Layout",
      popup: "Small: tile for the overview",
      full: "Large: all details, also for your own popup",
      border: "Show outer border",
      link_local_only: "Show the BamBuddy link only on the home network",
      link_local_hint: "Home network means: Home Assistant is open at its internal address.",
      colors: "Colors",
      multi: "Colorful",
      single: "Single color",
      color: "Color",
      entity: "Print status sensor (empty = automatic)",
      tap_action: "When tapped (default = built-in popup)",
      hash: "Link to the built-in popup, e.g. #printer-card",
    },
  },
};

const textsFor = (hass) => TEXTS[(hass?.language || "de").startsWith("de") ? "de" : "en"];

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

const icon = (name) => `<ha-icon icon="mdi:${name}"></ha-icon>`;

/** Farbe aus dem Editor ([r, g, b]) oder aus YAML ("#5b6bd6"); null, wenn ungültig. */
function parseColor(value) {
  if (Array.isArray(value)) {
    const ok = value.length === 3 && value.every((n) => Number.isInteger(n) && n >= 0 && n <= 255);
    return ok ? value : null;
  }
  const hex = /^#([0-9a-f]{6})$/i.exec(value || "");
  return hex ? [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) : null;
}

/** Auf hellen Farben sind dunkle Symbole besser zu erkennen als weiße. */
const isBright = ([red, green, blue]) => (red * 299 + green * 587 + blue * 114) / 1000 > 165;

/**
 * Im Heimnetz? Den Namen des WLANs verrät der Browser nicht, wohl aber die Adresse, unter der
 * Home Assistant gerade offen ist. Die App wechselt im eigenen WLAN auf die interne.
 */
function isLocal(config) {
  const hostOf = (url) => {
    try {
      return new URL(url).hostname;
    } catch {
      return null;
    }
  };
  const host = location.hostname;
  const internal = hostOf(config?.internal_url);
  return (
    (host === internal && internal !== hostOf(config?.external_url)) ||
    /^(localhost|[^.:]+|.+\.local|(127|10)(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|\[f[cde].+\])$/i.test(host)
  );
}

/** Alle Entitäten des Druckers und seiner AMS, gefunden über die Integration statt über Namen. */
function findEntities(hass, wanted) {
  const own = Object.values(hass.entities || {}).filter((e) => e.platform === PLATFORM);
  const status = wanted
    ? hass.entities?.[wanted]
    : own.find((e) => e.translation_key === "print_status");
  if (!status) return null;
  const url = hass.devices?.[status.device_id]?.configuration_url;
  const ids = { slots: [], url: /^https?:\/\//.test(url || "") ? url : null };
  for (const e of own) {
    if (e.device_id === status.device_id) {
      ids[`${e.entity_id.split(".")[0]}.${e.translation_key}`] = e.entity_id;
    } else if (
      e.translation_key === "ams_slot" &&
      hass.devices?.[e.device_id]?.via_device_id === status.device_id
    ) {
      ids.slots.push(e.entity_id);
    }
  }
  ids.slots.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return ids;
}

const duration = (minutes) => {
  const m = Math.max(0, Math.round(minutes));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} h`;
};

/** "Snoopy_Figur.gcode.3mf" wird zu "Snoopy Figur". */
const printName = (raw) =>
  String(raw || "").replace(/(\.gcode)?(\.3mf)?$/i, "").replace(/_+/g, " ").trim();

/** Übersetzt die Entitäten in genau das, was die Karte anzeigt. */
function buildModel(hass, ids) {
  const t = textsFor(hass);
  const lang = hass.locale?.language || hass.language || "de";
  const timeZone = hass.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;
  const obj = (key) => {
    const s = hass.states[ids[key]];
    return s && !["unavailable", "unknown"].includes(s.state) ? s : null;
  };
  const number = (key) => {
    const s = obj(key);
    const n = s ? Number(s.state) : NaN;
    return Number.isFinite(n) ? n : null;
  };

  const raw = obj("sensor.print_status")?.state || "offline";
  const plate = obj("binary_sensor.plate_clear_needed")?.state;
  let state = raw === "slicing" ? "preparing" : raw;
  // Nach dem Räumen der Platte bleibt der Drucker auf "fertig" stehen.
  if (state === "idle" || (["finished", "failed"].includes(state) && plate === "off")) state = "ready";
  if (!["ready", "preparing", "printing", "paused", "finished", "failed"].includes(state)) state = "offline";

  const active = ["preparing", "printing", "paused"].includes(state);
  const name = printName(obj("sensor.current_print")?.state);
  const progress = Math.min(100, Math.max(0, Math.round(number("sensor.progress") ?? 0)));
  const remaining = number("sensor.remaining_time");
  const left = active && remaining > 0 ? duration(remaining) : null;
  const endState = obj("sensor.end_time");
  // Pausiert steht das Ende noch nicht fest.
  const end = left && state !== "paused" ? new Date(endState ? endState.state : Date.now() + remaining * 6e4) : null;
  const endTime = end && end.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", timeZone });
  const day = (d) => d.toLocaleDateString("en-CA", { timeZone });
  const days = end ? Math.round((Date.parse(day(end)) - Date.parse(day(new Date()))) / 864e5) : 0;
  const weekday = days < 1 ? "" : days === 1 ? t.tomorrow : end.toLocaleDateString(lang, { weekday: "short", timeZone });
  const at = endTime && t.clock(endTime);

  // Die Druckphase sagt genauer, was gerade passiert, z. B. "Heizbett wird aufgeheizt".
  const stage = obj("sensor.print_stage");
  const stageText =
    active && stage && !["printing", "idle", "preparing", "paused_by_user"].includes(stage.state)
      ? hass.formatEntityState?.(stage) || null
      : null;

  const degrees = (n) => `${Math.round(n)}°`;
  const heat = (key, targetKey, label, iconName, color) => {
    const now = number(`sensor.${key}`) ?? number(`sensor.left_${key}`);
    if (now === null) return null;
    const target = number(`number.${targetKey}`) ?? number(`number.left_${targetKey}`);
    return {
      id: ids[`sensor.${key}`] || ids[`sensor.left_${key}`],
      icon: iconName, color, label, value: degrees(now),
      // Beim Aufheizen beide Werte, am Ziel nur noch einer.
      heating: target > 0 && Math.abs(target - now) > 3 ? `${Math.round(now)} / ${degrees(target)}` : null,
    };
  };

  const layer = number("sensor.current_layer");
  const layers = number("sensor.total_layers");
  const spool = (id) => {
    const s = hass.states[id];
    if (!s || s.state === "unavailable") return null;
    const a = s.attributes;
    return {
      id,
      empty: a.empty === true,
      rgb: parseColor(a.color),
      active: active && a.active === true,
      number: a.slot,
      name: a.empty ? t.empty : a.type || s.state,
      remaining: Number.isFinite(a.remaining) ? Math.round(a.remaining) : null,
    };
  };
  const external = ids["sensor.external_spool"];

  return {
    state, active, name, progress, left, at, weekday, stageText,
    status: stageText || t[state],
    heats: [
      heat("nozzle_temperature", "nozzle_target_temperature", t.nozzle, "printer-3d-nozzle", "red"),
      heat("bed_temperature", "bed_target_temperature", t.bed, "radiator", "orange"),
    ],
    layer: active && layer !== null && layers ? `${t.layer} ${layer} / ${layers}` : null,
    spools: (ids.slots.length ? ids.slots : [external]).map(spool).filter(Boolean),
    problems: (obj("sensor.hms_errors")?.attributes.errors || []).filter((e) => e.severity === "error").length,
    maintenance: obj("sensor.maintenance")?.attributes.due_count || 0,
    plate: plate === "on",
    light: obj("light.chamber_light")?.state,
    camera: Boolean(obj("camera.camera")),
    cover: Boolean(obj("image.cover")),
  };
}

const STATE_COLOR = { paused: COLORS.orange, failed: COLORS.red };

const STYLE = `
  :host { display: block; --accent: ${COLORS.green}; }
  * { box-sizing: border-box; }
  ha-card, dialog { font-variant-numeric: tabular-nums; color: var(--primary-text-color); }
  button {
    font: inherit; color: inherit; text-align: inherit; border: 0; margin: 0; padding: 0;
    background: none; cursor: pointer; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent;
  }
  button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  ha-icon { display: flex; }
  .muted { color: var(--secondary-text-color); }
  .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .surface {
    background: var(--drucker-tile-background, var(--ha-card-background, var(--card-background-color, #fff)));
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
    box-shadow: var(--ha-card-box-shadow, none);
    border-radius: 24px;
  }
  .circle {
    flex: none; width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center;
    background: var(--c); color: var(--on, #fff); --mdc-icon-size: 22px;
  }
  .off { --c: var(--disabled-color, #8a8d99); --on: #fff; }

  /* Äußerer Rahmen: an- und abschaltbar */
  ha-card.outer { border-radius: 30px; overflow: visible; }
  ha-card.outer.full { padding: 12px; background: color-mix(in srgb, var(--ha-card-background, var(--card-background-color, #fff)) 45%, transparent); }
  ha-card.outer.tile { border-radius: 26px; }
  ha-card.outer.plain {
    background: none; border: none; box-shadow: none; border-radius: 0; padding: 0;
    -webkit-backdrop-filter: none; backdrop-filter: none;
  }
  /* Home Assistant zeichnet Unschärfe und Glanz der Karte über ::before. */
  ha-card.outer.plain::before { display: none; }
  .plain .surface { -webkit-backdrop-filter: var(--ha-card-backdrop-filter, none); backdrop-filter: var(--ha-card-backdrop-filter, none); }

  /* Kleine Kachel */
  .compact { display: block; width: 100%; padding: 13px 16px 13px 13px; border-radius: inherit; }
  .plain .compact { padding: 4px 0; }
  .row { display: flex; align-items: center; gap: 12px; }
  .grow { flex: 1; min-width: 0; }
  .compact .status { font-size: 16px; font-weight: 600; line-height: 1.3; }
  .compact .muted { font-size: 13px; line-height: 1.35; }
  .compact .big { font-size: 19px; font-weight: 600; letter-spacing: -.02em; white-space: nowrap; }
  .bar { height: 5px; margin-top: 12px; border-radius: 3px; overflow: hidden; background: color-mix(in srgb, var(--primary-text-color) 13%, transparent); }
  .bar i { display: block; height: 100%; border-radius: 3px; background: var(--accent); }

  .head { display: flex; align-items: center; padding: 0 6px 0 8px; margin-bottom: 14px; font-size: 16px; font-weight: 600; }
  .head button { width: 40px; height: 40px; margin: -8px; display: grid; place-items: center; border-radius: 50%; }

  /* Großer Bereich oben */
  .stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .hero { padding: 8px; }
  .hero .frame {
    position: relative; display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; border-radius: 18px; overflow: hidden;
    background: color-mix(in srgb, var(--primary-text-color) 9%, transparent); color: var(--secondary-text-color); --mdc-icon-size: 40px;
  }
  .picture { display: block; object-fit: cover; width: 100%; height: 100%; }
  .picture[hidden] { display: none; }
  .hero .live { position: absolute; inset: 0; }
  .hero .cover { position: absolute; right: 10px; bottom: 10px; width: 56px; height: 56px; padding: 4px; border-radius: 14px; background: rgba(255, 255, 255, .82); }
  .hero .cover:not(:has(.picture:not([hidden]))) { display: none; }
  .chip {
    position: absolute; top: 10px; left: 10px; display: flex; align-items: center; gap: 7px; max-width: calc(100% - 20px); padding: 5px 11px 5px 9px;
    border-radius: 99px; font-size: 13px; font-weight: 600; color: #fff; background: rgba(20, 22, 30, .62);
  }
  .chip i { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
  .hero .text { padding: 10px 10px 7px; }
  .hero .line { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .hero .big { font-size: 28px; font-weight: 650; letter-spacing: -.025em; line-height: 1.2; font-variant-numeric: normal; white-space: nowrap; }
  .hero .sub { font-size: 14px; line-height: 1.4; }

  .steps { display: flex; margin: 14px -6px 0; }
  .step { flex: 1; min-width: 0; position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 12px; }
  .dot {
    width: 30px; height: 30px; margin: 4px 0; border-radius: 50%; display: grid; place-items: center; --mdc-icon-size: 17px;
    background: color-mix(in srgb, var(--primary-text-color) 11%, transparent); color: var(--secondary-text-color);
  }
  .step.done .dot { background: var(--accent); color: var(--on, #fff); }
  .step.now .dot {
    width: 38px; height: 38px; margin: 0; --mdc-icon-size: 22px;
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 22%, transparent);
  }
  .step.now { font-weight: 600; }
  .step:not(.now) { color: var(--secondary-text-color); }
  .step + .step::before {
    content: ""; position: absolute; top: 18px; height: 3px; border-radius: 2px;
    left: calc(-50% + 20px); right: calc(50% + 20px);
    background: linear-gradient(to right, var(--accent) var(--fill, 0%), color-mix(in srgb, var(--primary-text-color) 13%, transparent) var(--fill, 0%));
  }
  .step.now + .step::before { left: calc(-50% + 27px); }
  .step.now::before { right: calc(50% + 27px) !important; }

  /* Kacheln */
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .info { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 62px; padding: 8px 6px 8px 10px; }
  .info .circle { width: 38px; height: 38px; --mdc-icon-size: 20px; }
  .info .value { font-size: 15px; font-weight: 600; line-height: 1.3; letter-spacing: -.015em; }
  .info .label { font-size: 12.5px; line-height: 1.3; }

  .spools { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 10px 6px 9px; row-gap: 8px; }
  .spool { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; font-size: 12px; line-height: 1.3; text-align: center; }
  .spool .color {
    width: 30px; height: 30px; margin: 3px; border-radius: 50%; display: grid; place-items: center; font-size: 13px; font-weight: 600;
    background: var(--c, transparent); color: var(--on-c, inherit);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-text-color) 28%, transparent);
  }
  .spool.active .color { outline: 3px solid var(--accent); outline-offset: 2px; }
  .spool.active { font-weight: 600; }
  .spool > div { max-width: 100%; }

  .warn { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 14px; font-size: 14px; font-weight: 600; --mdc-icon-size: 20px; }
  .warn ha-icon { color: ${COLORS.red}; }

  .actions { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 10px; }
  .action {
    height: 62px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
    font-size: 12.5px; font-weight: 600; --mdc-icon-size: 20px;
  }
  .action ha-icon { color: var(--c); }
  .action.lit ha-icon { filter: drop-shadow(0 0 5px currentColor); }
  .action.sure { background: ${COLORS.red}; color: #fff; }
  .action.sure ha-icon { color: #fff; }
  .action[disabled] { opacity: .5; cursor: default; }
  .foot { display: block; margin: 2px auto 0; font-size: 12px; line-height: 16px; }
  .missing { padding: 16px; }

  /* Einfarbig: zarte Flächen in der gewählten Farbe, nur der aktuelle Schritt ist kräftig. */
  .single .info .circle, .single .step.done:not(.now) .dot {
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: color-mix(in srgb, var(--accent) var(--ink, 82%), var(--primary-text-color));
  }
  .single .action:not(.sure) ha-icon { color: color-mix(in srgb, var(--accent) var(--ink, 82%), var(--primary-text-color)); }

  dialog {
    width: min(430px, calc(100vw - 16px)); max-width: none; max-height: calc(100dvh - 32px); overflow: auto;
    margin: auto; padding: 18px 14px 14px; border-radius: 32px;
    border: 1px solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
    background: var(--drucker-popup-background, var(--ha-dialog-surface-background, var(--primary-background-color, #fafafa)));
    -webkit-backdrop-filter: blur(24px) saturate(1.2); backdrop-filter: blur(24px) saturate(1.2);
    box-shadow: 0 12px 48px rgba(0, 0, 0, .3); font-family: inherit;
  }
  dialog::backdrop { background: rgba(0, 0, 0, .22); }
  dialog[open] { animation: rise .18s ease-out; }
  @keyframes rise { from { opacity: 0; transform: translateY(16px); } }
  @media (max-width: 500px) {
    dialog { margin-bottom: calc(8px + env(safe-area-inset-bottom, 0px)); }
  }
  @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } }
`;

// Home Assistant meldet eigene Seitenwechsel als location-changed, der Browser die übrigen.
const LINK_EVENTS = ["location-changed", "popstate", "hashchange"];

class BambuddyDruckerCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement(EDITOR);
  }

  static getStubConfig() {
    return { layout: "popup", border: true };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card></ha-card><dialog></dialog>`;
    this._card = this.shadowRoot.querySelector("ha-card");
    this._dialog = this.shadowRoot.querySelector("dialog");
    // Bilder bleiben beim Neuzeichnen erhalten, damit nichts flackert.
    this._images = { camera: new Image(), cover: new Image() };
    for (const image of Object.values(this._images)) {
      image.className = "picture";
      image.alt = "";
      image.hidden = true;
    }
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    // Während eines Tipps nicht neu zeichnen, sonst ginge er verloren.
    this.shadowRoot.addEventListener("pointerdown", () => { this._pressed = true; });
    this._release = () => setTimeout(() => {
      if (!this._pressed) return;
      this._pressed = false;
      this._render();
    }, 60);
    this._dialog.addEventListener("close", () => this._onClose());
    this._syncLink = this._syncLink.bind(this);
    // Popups liegen geschlossen außerhalb des Bildes: beim Öffnen sofort ein neues Kamerabild.
    this._visible = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) this._loadCamera();
    });
  }

  setConfig(config) {
    if (config.entity && !String(config.entity).startsWith("sensor.")) {
      throw new Error("entity: sensor.… erwartet");
    }
    if (config.layout && !["popup", "full"].includes(config.layout)) {
      throw new Error('layout: "popup" oder "full" erwartet');
    }
    if (config.colors && !["multi", "single"].includes(config.colors)) {
      throw new Error('colors: "multi" oder "single" erwartet');
    }
    if (config.color !== undefined && !parseColor(config.color)) {
      throw new Error('color: "#rrggbb" oder [r, g, b] erwartet');
    }
    if (config.hash && !/^#?[^\s#]+$/.test(config.hash)) {
      throw new Error('hash: "#name" ohne Leerzeichen erwartet');
    }
    this._config = { layout: "popup", border: true, colors: "multi", ...config };
    this._registry = null;
    if (this._config.layout === "full" && this._dialog.open) this._dialog.close();
    this._render();
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    const known = this._ids && this._registry === hass.entities && this._devices === hass.devices;
    const changed =
      !old || !known || old.language !== hass.language || old.locale !== hass.locale ||
      Object.values(this._ids).flat().some((id) => old.states[id] !== hass.states[id]);
    if (changed) this._render();
  }

  connectedCallback() {
    for (const name of LINK_EVENTS) window.addEventListener(name, this._syncLink);
    for (const name of ["pointerup", "pointercancel"]) window.addEventListener(name, this._release);
    this._visible.observe(this._card);
    this._visible.observe(this._dialog);
    this._timer = setInterval(() => this._loadCamera(), CAMERA_SECONDS * 1000);
    this._render();
    // Erst nach dem Zeichnen steht fest, ob die Karte sichtbar ist.
    requestAnimationFrame(this._syncLink);
  }

  disconnectedCallback() {
    for (const name of LINK_EVENTS) window.removeEventListener(name, this._syncLink);
    for (const name of ["pointerup", "pointercancel"]) window.removeEventListener(name, this._release);
    clearInterval(this._timer);
    this._visible.disconnect();
    this._pressed = false;
    // Der Link bleibt stehen, damit das Popup nach einem Neuaufbau wieder aufgeht.
    this._byLink = false;
    if (this._dialog.open) this._dialog.close();
  }

  getCardSize() {
    return this._config?.layout === "full" ? 9 : 2;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _render() {
    if (!this._hass || !this._config || this._pressed) return;
    const t = textsFor(this._hass);
    if (!this._ids || this._registry !== this._hass.entities || this._devices !== this._hass.devices) {
      this._registry = this._hass.entities;
      this._devices = this._hass.devices;
      this._ids = findEntities(this._hass, this._config.entity);
    }
    const full = this._config.layout === "full";
    const single = this._config.colors === "single";
    const classes = `outer ${full ? "full" : "tile"}${this._config.border === false ? " plain" : ""}${single ? " single" : ""}`;
    this._dialog.className = single ? "single" : "";
    if (this._card.className !== classes) this._card.className = classes;

    if (!this._ids) {
      this._set(this._card, `<div class="missing">${escapeHtml(t.missing)}</div>`);
      return;
    }
    const model = buildModel(this._hass, this._ids);
    this._applyColor(model);
    this._set(this._card, full ? this._details(model, t) : this._compact(model, t));
    if (!full && this._dialog.open) {
      this._set(
        this._dialog,
        `<div class="head"><div class="grow">${escapeHtml(t.title)}</div>
          <button data-do="close" aria-label="${escapeHtml(t.close)}">${icon("close")}</button></div>
        ${this._details(model, t)}`
      );
    }
    this._loadCover();
    this._loadCamera(true);
  }

  /** Bunt zeigt die Farbe den Zustand (grün, orange, rot), einfarbig immer die gewählte. */
  _applyColor(model) {
    if (this._config.colors !== "single") {
      this.style.setProperty("--accent", STATE_COLOR[model.state] || COLORS.green);
      this.style.removeProperty("--on");
      this.style.removeProperty("--ink");
      return;
    }
    const rgb = parseColor(this._config.color) || DEFAULT_COLOR;
    this.style.setProperty("--accent", `rgb(${rgb.join(", ")})`);
    this.style.setProperty("--on", isBright(rgb) ? "#1c1c1e" : "#fff");
    this.style.setProperty("--ink", isBright(rgb) ? "55%" : "82%");
  }

  /** Nur bei echter Änderung neu zeichnen, damit der Fokus erhalten bleibt. */
  _set(target, html) {
    if (target._html === html) return;
    const focused = target.contains(this.shadowRoot.activeElement)
      ? this.shadowRoot.activeElement.dataset.do
      : null;
    target._html = html;
    target.innerHTML = html;
    for (const place of target.querySelectorAll("[data-image]")) place.append(this._images[place.dataset.image]);
    if (focused) target.querySelector(`[data-do="${focused}"]`)?.focus({ preventScroll: true });
  }

  _loadCover() {
    const image = this._images.cover;
    const stateObj = this._hass.states[this._ids["image.cover"]];
    const url = stateObj?.attributes.entity_picture;
    if (!image.isConnected || !url || this._coverFrom === stateObj.state) return;
    this._coverFrom = stateObj.state;
    image.onload = () => { image.hidden = false; };
    image.onerror = () => { image.hidden = true; };
    image.src = this._hass.hassUrl ? this._hass.hassUrl(url) : url;
  }

  /** Alle paar Sekunden ein neues Bild, aber nur, solange es wirklich zu sehen ist. */
  _loadCamera(firstOnly = false) {
    const image = this._images.camera;
    const url = this._hass?.states[this._ids?.["camera.camera"]]?.attributes.entity_picture;
    if (!image.isConnected || !url || document.hidden || this._loading || (firstOnly && image.src)) return;
    const box = image.closest(".frame").getBoundingClientRect();
    if (!box.width || box.bottom < 0 || box.top > innerHeight) return;
    const next = new Image();
    this._loading = true;
    next.onload = () => {
      this._loading = false;
      // Das Bild austauschen statt seine Adresse: Sonst lädt der Browser es ein zweites Mal.
      next.className = image.className;
      next.alt = "";
      image.replaceWith(next);
      this._images.camera = next;
    };
    next.onerror = () => { this._loading = false; };
    const full = this._hass.hassUrl ? this._hass.hassUrl(url) : url;
    next.src = `${full}${full.includes("?") ? "&" : "?"}time=${Date.now()}`;
  }

  _compact(m, t) {
    const calm = ["ready", "offline"].includes(m.state);
    const sub = m.active ? this._left(m, t, true) : this._hint(m, t);
    return `
      <button class="compact" data-do="open" aria-haspopup="dialog" title="${escapeHtml(t.details)}">
        <div class="row">
          <div class="circle ${calm ? "off" : ""}" style="${calm ? "" : "--c:var(--accent)"}">${icon("printer-3d-nozzle")}</div>
          <div class="grow">
            <div class="status cut">${escapeHtml(m.status)}</div>
            <div class="muted cut">${escapeHtml(sub)}</div>
          </div>
          ${m.active ? `<div class="big">${m.progress} %</div>` : ""}
        </div>
        ${m.active ? `<div class="bar"><i style="width:${m.progress}%"></i></div>` : ""}
      </button>`;
  }

  _left(m, t, short = false) {
    if (!m.left) return t.calculating;
    if (short || !m.at) return t.left(m.left);
    return m.weekday ? t.doneOn(m.weekday, m.left) : t.doneIn(m.left);
  }

  _hint(m, t) {
    if (m.state === "offline") return t.offlineHint;
    if (m.plate) return t.clearPlateHint;
    return m.name ? t.last(m.name) : t.noPrint;
  }

  _details(m, t) {
    return `
      <div class="stack">
        ${this._hero(m, t)}
        ${m.problems ? `<button class="surface warn" data-more="sensor.hms_errors">${icon("alert-circle")}${escapeHtml(t.problems(m.problems))}</button>` : ""}
        ${this._tiles(m.heats)}
        ${this._spools(m)}
        ${this._actions(m, t)}
        ${m.maintenance ? `<button class="foot muted" data-more="sensor.maintenance">${escapeHtml(t.maintenance(m.maintenance))}</button>` : ""}
      </div>`;
  }

  /** Kamerabild mit Druckbild in der Ecke, darunter Uhrzeit und Zeitstrahl. */
  _hero(m, t) {
    const steps = ["tune-vertical", "printer-3d-nozzle", "flag-checkered", "tray-remove"];
    const now = { preparing: 0, printing: 1, paused: 1, finished: 2 }[m.state];
    const fill = (i) => (i <= now ? 100 : i === now + 1 && now === 1 ? m.progress : 0);
    const chip = [m.status, m.name].filter(Boolean).join(" · ");
    return `
      <div class="surface hero">
        ${
          m.camera
            ? `<button class="frame" data-more="camera.camera" aria-label="${escapeHtml(t.camera)}">
                ${icon("camera")}<span class="live" data-image="camera"></span>
                ${m.cover ? `<span class="cover" data-image="cover"></span>` : ""}
                ${m.active ? `<span class="chip"><i></i><span class="cut">${escapeHtml(chip)}</span></span>` : ""}
              </button>`
            : ""
        }
        <div class="text">
          <div class="line">
            <div class="big cut">${escapeHtml((m.active && m.at) || t[m.state])}</div>
            ${m.active ? `<div class="big">${m.progress} %</div>` : ""}
          </div>
          <div class="line sub muted">
            <span class="cut">${escapeHtml(m.active ? this._left(m, t) : this._hint(m, t))}</span>
            ${m.layer ? `<span class="cut">${escapeHtml(m.layer)}</span>` : ""}
          </div>
          ${
            now === undefined
              ? ""
              : `<div class="steps">${steps
                  .map(
                    (name, i) =>
                      `<div class="step ${i <= now ? "done" : ""} ${i === now ? "now" : ""}" style="--fill:${fill(i)}%"><div class="dot">${icon(m.state === "paused" && i === now ? "pause" : name)}</div>${escapeHtml(t.steps[i])}</div>`
                  )
                  .join("")}</div>`
          }
        </div>
      </div>`;
  }

  _tiles(tiles) {
    const shown = tiles.filter(Boolean);
    if (!shown.length) return "";
    return `<div class="grid">${shown
      .map(
        (x, i) =>
          `<button class="surface info" data-id="${escapeHtml(x.id)}" ${shown.length % 2 && i === shown.length - 1 ? 'style="grid-column:1/-1"' : ""}>
            <div class="circle" style="--c:${COLORS[x.color]}">${icon(x.icon)}</div>
            <div class="grow"><div class="value cut">${escapeHtml(x.heating || x.value)}</div><div class="label muted cut">${escapeHtml(x.label)}</div></div>
          </button>`
      )
      .join("")}</div>`;
  }

  _spools(m) {
    if (!m.spools.length) return "";
    return `<div class="surface spools" ${m.spools.length < 4 ? `style="grid-template-columns:repeat(${m.spools.length},minmax(0,1fr))"` : ""}>${m.spools
      .map((s) => {
        const color = s.rgb && !s.empty ? `--c:rgb(${s.rgb.join(",")});--on-c:${isBright(s.rgb) ? "#1c1c1e" : "#fff"}` : "";
        return `<button class="spool ${s.active ? "active" : ""}" data-id="${escapeHtml(s.id)}">
          <div class="color" style="${color}">${escapeHtml(s.number ?? "")}</div>
          <div class="cut">${escapeHtml(s.name)}${s.remaining === null || s.empty ? "" : ` <span class="muted">${s.remaining} %</span>`}</div>
        </button>`;
      })
      .join("")}</div>`;
  }

  _actions(m, t) {
    const has = (key) => {
      const s = this._hass.states[this._ids[key]];
      return s && s.state !== "unavailable";
    };
    const button = (action, name, color, label, { confirm = false, lit = false } = {}) => {
      const sure = confirm && this._ask === action;
      return `<button class="surface action ${sure ? "sure" : ""} ${lit ? "lit" : ""}" data-do="${action}" style="--c:${COLORS[color]}" ${this._busy === action ? "disabled" : ""}>${icon(name)}${escapeHtml(sure ? t.sure : label)}</button>`;
    };
    const actions = [
      m.active && m.state !== "paused" && has("button.pause") && button("pause", "pause", "orange", t.pause),
      m.state === "paused" && has("button.resume") && button("resume", "play", "green", t.resume),
      m.active && has("button.stop") && button("stop", "stop", "red", t.stop, { confirm: true }),
      m.plate && !m.active && has("button.plate_cleared") && button("plate_cleared", "tray-remove", "green", t.plate, { confirm: true }),
      m.light && button("light", m.light === "on" ? "lightbulb-on" : "lightbulb-outline", "orange", t.light, { lit: m.light === "on" }),
      this._ids.url && (!this._config.link_local_only || isLocal(this._hass.config)) && button("web", "open-in-new", "blue", t.web),
    ].filter(Boolean);
    return actions.length ? `<div class="actions">${actions.join("")}</div>` : "";
  }

  _onClick(ev) {
    this._pressed = false;
    if (ev.target === this._dialog) {
      // Nur ein Tipp neben das Popup schließt es, nicht einer auf den Rand darin.
      const box = this._dialog.getBoundingClientRect();
      const inside =
        ev.clientX >= box.left && ev.clientX <= box.right &&
        ev.clientY >= box.top && ev.clientY <= box.bottom;
      if (!inside) this._dialog.close();
      return;
    }
    const target = ev.target.closest?.("[data-do], [data-id], [data-more]");
    if (!target || target.disabled) return;
    ev.stopPropagation();
    const { do: action, id, more } = target.dataset;
    if (id || more) this._moreInfo(id || this._ids[more]);
    else if (action === "open") this._open();
    else if (action === "close") this._dialog.close();
    else if (action === "web") window.open(this._ids.url, "_blank", "noreferrer");
    else if (action === "light") this._call(action, "light", "toggle", this._ids["light.chamber_light"]);
    else if (["stop", "plate_cleared"].includes(action) && !this._confirmed(action)) this._render();
    else this._call(action, "button", "press", this._ids[`button.${action}`]);
  }

  /** Erst der zweite Tipp zählt; ein versehentlicher Doppeltipp nicht. */
  _confirmed(action) {
    const now = Date.now();
    if (this._ask === action) {
      if (now - this._askedAt < 500) return false;
      clearTimeout(this._askTimer);
      this._ask = null;
      return true;
    }
    this._ask = action;
    this._askedAt = now;
    clearTimeout(this._askTimer);
    this._askTimer = setTimeout(() => {
      this._ask = null;
      this._render();
    }, CONFIRM_SECONDS * 1000);
    return false;
  }

  async _call(action, domain, service, entity_id) {
    if (this._busy) return;
    this._busy = action;
    this._render();
    try {
      await this._hass.callService(domain, service, { entity_id });
    } catch (err) {
      // Home Assistant zeigt die Fehlermeldung selbst an.
    } finally {
      this._busy = null;
      this._render();
    }
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    // Das eingebaute Popup läge sonst über dem Fenster von Home Assistant.
    if (this._dialog.open) this._dialog.close();
    this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
  }

  /** Eingebautes Popup, oder die eingestellte Aktion, z. B. ein eigenes Popup (#…). */
  _open() {
    const tap = this._config.tap_action;
    if (!tap?.action || tap.action === "default") {
      this._show();
      return;
    }
    this.dispatchEvent(
      new CustomEvent("hass-action", {
        bubbles: true,
        composed: true,
        detail: { config: { entity: this._ids["sensor.print_status"], tap_action: tap }, action: "tap" },
      })
    );
  }

  _show() {
    this._dialog.showModal();
    this._render();
  }

  get _linkActive() {
    const hash = this._config?.hash;
    return Boolean(hash) && location.hash === `#${hash.replace(/^#/, "")}`;
  }

  /** Öffnet das eingebaute Popup, sobald sein Link in der Adresse steht, und schließt es danach. */
  _syncLink() {
    if (!this.isConnected || !this._hass || this._config?.layout === "full") return;
    if (this._linkActive) {
      // Ein unsichtbares Popup würde die ganze Seite sperren.
      if (this._dialog.open || !this.getClientRects().length) return;
      this._byLink = true;
      this._show();
    } else if (this._byLink) {
      this._byLink = false;
      this._dialog.close();
    }
  }

  _onClose() {
    // Das Ereignis kommt verzögert: Nach einem Neuaufbau kann das Popup schon wieder offen sein.
    if (this._dialog.open) return;
    if (this._byLink && this._linkActive) {
      this._byLink = false;
      history.replaceState(history.state, "", location.pathname + location.search);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: true } }));
    }
    this._render();
  }
}

class BambuddyDruckerCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;
    const t = textsFor(this._hass).editor;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => textsFor(this._hass).editor[s.name];
      this._form.computeHelper = (s) =>
        s.name === "link_local_only" ? textsFor(this._hass).editor.link_local_hint : undefined;
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const config = { ...ev.detail.value };
        for (const key of ["entity", "tap_action", "hash", "link_local_only"]) if (!config[key]) delete config[key];
        if (config.colors !== "single") delete config.color;
        this.dispatchEvent(
          new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true })
        );
      });
      this.append(this._form);
    }
    const choice = (name, values) => ({
      name,
      required: true,
      selector: { select: { mode: "list", options: values.map((value) => ({ value, label: t[value] })) } },
    });
    this._form.schema = [
      choice("layout", ["popup", "full"]),
      { name: "border", selector: { boolean: {} } },
      { name: "link_local_only", selector: { boolean: {} } },
      choice("colors", ["multi", "single"]),
      ...(this._config.colors === "single" ? [{ name: "color", selector: { color_rgb: {} } }] : []),
      { name: "entity", selector: { entity: { integration: PLATFORM, domain: "sensor" } } },
      ...(this._config.layout === "full"
        ? []
        : [
            { name: "tap_action", selector: { ui_action: {} } },
            { name: "hash", selector: { text: {} } },
          ]),
    ];
    this._form.hass = this._hass;
    this._form.data = {
      layout: "popup",
      border: true,
      colors: "multi",
      ...this._config,
      color: parseColor(this._config.color) || DEFAULT_COLOR,
    };
  }
}

if (!customElements.get(CARD)) {
  customElements.define(CARD, BambuddyDruckerCard);
  customElements.define(EDITOR, BambuddyDruckerCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: CARD,
    name: "BamBuddy Drucker",
    description: "Fortschritt, Temperaturen, Filament und Steuerung deines 3D-Druckers",
    preview: true,
    documentationURL: "https://github.com/Sierra0098/bambuddy-printer-card",
  });
  console.info(`%c BAMBUDDY-DRUCKER-CARD %c ${VERSION} `, "background:#43a047;color:#fff", "");
}
