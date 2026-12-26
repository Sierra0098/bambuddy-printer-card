// Prüft die Karte in Chromium mit erfundenen Daten: `npm test`.
// Mit SHOTS=<Ordner> werden zusätzlich Bilder gespeichert.
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const mdi = require("@mdi/js");

const code = fs.readFileSync(path.join(__dirname, "../dist/bambuddy-drucker-card.js"), "utf8");
const NOW = new Date("2026-03-14T17:22:00+01:00");

const slot = (n, color, type, remaining, active = false) => ({ slot: n, color, type, name: `${type} Basic`, remaining, active, empty: false });
const base = {
  "sensor.print_status": ["printing"],
  "sensor.print_stage": ["printing"],
  "sensor.current_print": ["Kleine_Vase_mit_Rillen.gcode.3mf"],
  "sensor.progress": ["45.0"],
  "sensor.remaining_time": ["80"],
  "sensor.end_time": ["2026-03-14T17:42:00+00:00"],
  "sensor.current_layer": ["118"],
  "sensor.total_layers": ["263"],
  "sensor.nozzle_temperature": ["219.6"],
  "sensor.bed_temperature": ["55.0"],
  "sensor.chamber_temperature": ["31.0"],
  "number.nozzle_target_temperature": ["220.0"],
  "number.bed_target_temperature": ["55.0"],
  "sensor.active_filament": ["PLA Basic", {}],
  "sensor.external_spool": ["Generic PLA", { ...slot(1, "#FFFFFF", "PLA", null) }],
  "sensor.hms_errors": ["1", { errors: [{ severity: "notice" }] }],
  "sensor.maintenance": ["ok", { due_count: 0 }],
  "sensor.print_hours": ["126.2"],
  "binary_sensor.plate_clear_needed": ["off"],
  "light.chamber_light": ["on"],
  "camera.camera": ["idle", { entity_picture: "/kamera.svg?token=a" }],
  "image.cover": ["2026-03-14T15:00:00+00:00", { entity_picture: "/bild.svg?token=a" }],
  "button.pause": ["unknown"], "button.resume": ["unknown"], "button.stop": ["unknown"], "button.plate_cleared": ["unknown"],
};
const SLOTS = [["PLA Basic", slot(1, "#1E8E7E", "PLA", 79, true)], ["PLA Matte", slot(2, "#A4DBE8", "PLA", 89)], ["PETG", slot(3, "#BB3D43", "PETG", 34)], ["Empty", { slot: 4, empty: true, color: null }]];
const rest = { "sensor.remaining_time": ["0"], "sensor.end_time": ["unknown"], "number.nozzle_target_temperature": ["0.0"], "number.bed_target_temperature": ["0.0"], "sensor.nozzle_temperature": ["25"], "sensor.bed_temperature": ["17"], "light.chamber_light": ["off"] };
const STATES = {
  druckt: base,
  heizt: { ...base, "sensor.print_status": ["preparing"], "sensor.print_stage": ["heating_heatbed"], "sensor.progress": ["0"], "sensor.remaining_time": ["0"], "sensor.end_time": ["unknown"], "sensor.current_layer": ["0"], "sensor.bed_temperature": ["21"] },
  pausiert: { ...base, "sensor.print_status": ["paused"], "sensor.print_stage": ["paused_filament_runout"], "sensor.end_time": ["unknown"], "sensor.hms_errors": ["1", { errors: [{ severity: "error" }] }] },
  fertig: { ...base, ...rest, "sensor.print_status": ["finished"], "sensor.progress": ["100"], "sensor.print_stage": ["idle"], "binary_sensor.plate_clear_needed": ["on"] },
  fehler: { ...base, ...rest, "sensor.print_status": ["failed"], "binary_sensor.plate_clear_needed": ["on"] },
  bereit: { ...base, ...rest, "sensor.print_status": ["finished"], "sensor.progress": ["100"], "sensor.maintenance": ["overdue", { due_count: 3 }] },
  weg: Object.fromEntries(Object.keys(base).map((k) => [k, k === "sensor.print_status" ? ["offline"] : ["unavailable"]])),
};
const STAGES = { heating_heatbed: "Heizbett wird aufgeheizt", paused_filament_runout: "Pausiert: Filament ist leer" };

const THEMES = {
  hell: "--primary-text-color:#212121;--secondary-text-color:#5f6368;--primary-background-color:#f3f4f6;--card-background-color:#fff;--divider-color:rgba(0,0,0,.12)",
  dunkel: "--primary-text-color:#e6e7ea;--secondary-text-color:#a3a6ae;--primary-background-color:#111318;--card-background-color:#1d2026;--divider-color:rgba(255,255,255,.12)",
};
const COVER = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100"><defs><linearGradient id="g"><stop offset="0" stop-color="#2fb6a2"/><stop offset=".5" stop-color="#1e8e7e"/><stop offset="1" stop-color="#0f5f54"/></linearGradient></defs><ellipse cx="50" cy="90" rx="26" ry="5" fill="#000" opacity=".15"/><path d="M38 10h24c-1 14 14 26 14 48 0 18-8 30-14 32H38c-6-2-14-14-14-32 0-22 15-34 14-48z" fill="url(#g)"/><ellipse cx="50" cy="10" rx="12" ry="3" fill="#0b4a42"/></svg>`;
const CAMERA = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 192 108"><defs><linearGradient id="b" x2="0" y2="1"><stop offset="0" stop-color="#4b5160"/><stop offset="1" stop-color="#23262e"/></linearGradient><linearGradient id="g"><stop offset="0" stop-color="#2fb6a2"/><stop offset="1" stop-color="#0f5f54"/></linearGradient></defs><rect width="192" height="108" fill="url(#b)"/><path d="M40 82h112l22 26H18z" fill="#17191f"/><path d="M46 84h100l16 20H30z" fill="#2c3039"/><rect y="28" width="192" height="6" fill="#9aa1ad"/><rect x="78" y="18" width="34" height="26" rx="3" fill="#14161b"/><path d="M90 44h10l-3 8h-4z" fill="#c9a25a"/><path d="M80 53h32c5 8 7 16 5 24-2 9-6 13-10 14H85c-4-1-8-5-10-14-2-8 0-16 5-24z" fill="url(#g)"/><ellipse cx="96" cy="53" rx="16" ry="2.5" fill="#0b4a42"/></svg>`;

async function open(browser, name, { config = {}, theme = "hell", language = "de", width = 393, slots = SLOTS, host = "ha.test" } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 852 }, deviceScaleFactor: 2, timezoneId: "Europe/Berlin", locale: "de-DE" });
  page.setDefaultTimeout(5000);
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  await page.clock.install({ time: NOW });
  // Eine echte Adresse, weil about:blank kein history.replaceState mit Pfad erlaubt.
  await page.route(`http://${host}/**`, (route) => {
    const url = route.request().url();
    if (url.includes(".svg")) return route.fulfill({ contentType: "image/svg+xml", body: url.includes("kamera") ? CAMERA : COVER });
    return route.fulfill({ contentType: "text/html", body: "" });
  });
  await page.goto(`http://${host}/dashboard/start`);
  await page.setContent(`<meta charset="utf-8"><style>:root{${THEMES[theme]}}body{margin:0;padding:14px;font-family:Inter,Roboto,sans-serif;background:var(--primary-background-color)}</style><div id="root"></div>`);
  await page.evaluate((mdi) => {
    // Nachbau der Regeln, die ha-card in Home Assistant mitbringt.
    customElements.define("ha-card", class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: "open" }).innerHTML = `<style>:host{display:block;box-sizing:border-box;background:var(--ha-card-background,var(--card-background-color));border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color));box-shadow:var(--ha-card-box-shadow,none);border-radius:12px;position:relative}:host::before{content:"";position:absolute;inset:0;pointer-events:none}</style><slot></slot>`;
      }
    });
    customElements.define("ha-icon", class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        const key = "mdi" + this.getAttribute("icon").slice(4).split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("");
        this.attachShadow({ mode: "open" }).innerHTML = `<svg viewBox="0 0 24 24" style="display:block;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)"><path fill="currentColor" d="${mdi[key] || ""}"/></svg>`;
        if (!mdi[key]) window.missingIcon = key;
      }
    });
  }, mdi);
  await page.addScriptTag({ content: code, type: "module" });
  await page.waitForFunction(() => customElements.get("bambuddy-drucker-card"));
  await page.evaluate(([data, slots, stages, config, language]) => {
    window.calls = [];
    window.more = [];
    document.addEventListener("hass-more-info", (e) => window.more.push(e.detail.entityId));
    window.build = (data) => {
      const states = {};
      const entities = {};
      const add = (id, key, device_id, [state, attributes = {}]) => {
        states[id] = { entity_id: id, state, attributes };
        entities[id] = { entity_id: id, platform: "bambuddy", translation_key: key, device_id };
      };
      // Die Namen der Entitäten sind absichtlich andere als die Schlüssel.
      for (const [id, value] of Object.entries(data)) add(id.replace(".", ".test_"), id.split(".")[1], "drucker", value);
      slots.forEach((value, i) => add(`sensor.test_ams_fach_${i + 1}`, "ams_slot", "ams", value));
      add("sensor.fremd_fach_1", "ams_slot", "fremd", ["Fremd", {}]);
      return {
        language, locale: { language }, states, entities,
        config: { internal_url: "http://zuhause.test:8123", external_url: "https://ha.test" },
        devices: { drucker: { configuration_url: "http://192.168.1.5:8000" }, ams: { via_device_id: "drucker" }, fremd: { via_device_id: "anderer" } },
        formatEntityState: (s) => stages[s.state] || s.state,
        callService: async (...a) => void window.calls.push(a),
      };
    };
    const card = document.createElement("bambuddy-drucker-card");
    window.card = card;
    card.setConfig({ type: "custom:bambuddy-drucker-card", ...config });
    card.hass = window.build(data);
    document.getElementById("root").append(card);
  }, [STATES[name], slots, STAGES, config, language]);
  await page.waitForTimeout(150);
  page.text = () => page.evaluate(() => (window.card.shadowRoot.querySelector("dialog[open]") || window.card.shadowRoot.querySelector("ha-card")).innerText);
  page.isOpen = () => page.evaluate(() => window.card.shadowRoot.querySelector("dialog").open);
  page.shot = async (file) => process.env.SHOTS && page.screenshot({ path: path.join(process.env.SHOTS, file + ".png") });
  return page;
}

(async () => {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const done = async (page) => {
    assert.deepEqual(page.errors, []);
    assert.equal(await page.evaluate(() => window.missingIcon || null), null, "Symbol fehlt");
    await page.close();
  };
  let page;

  // Alle Zustände: nichts läuft über, alles passt auf ein iPhone.
  for (const name of Object.keys(STATES)) {
    for (const [theme, width] of [["hell", 393], ["dunkel", 375]]) {
      page = await open(browser, name, { theme, width, config: { layout: "full" } });
      await page.shot(`${name}-${theme}`);
      const wide = await page.evaluate(() => [...window.card.shadowRoot.querySelectorAll("ha-card *")].filter((e) => !e.closest("svg, ha-icon") && !e.classList.contains("cut") && e.clientWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
      assert.deepEqual(wide, [], `${name}: Text läuft über`);
      const height = await page.evaluate(() => window.card.offsetHeight);
      assert.ok(height < 660, `${name}: ${height} px hoch`);
      await done(page);
    }
  }

  const expected = {
    druckt: ["Druckt · Kleine Vase mit Rillen", "18:42 Uhr", "45 %", "Fertig in 1:20 h", "Schicht 118 / 263", "220°", "PLA 79 %", "Leer", "Pause", "Stopp", "Licht"],
    heizt: ["Heizbett wird aufgeheizt", "21 / 55°", "Restzeit wird berechnet"],
    pausiert: ["Pausiert: Filament ist leer", "45 %", "Noch 1:20 h", "Weiter", "1 Fehlermeldung am Drucker"],
    fertig: ["Fertig", "Bitte die Druckplatte leeren", "Platte frei"],
    fehler: ["Fehler", "Platte frei"],
    bereit: ["Bereit", "Zuletzt: Kleine Vase mit Rillen", "3 Wartungen fällig"],
    weg: ["Nicht erreichbar"],
  };
  for (const [name, parts] of Object.entries(expected)) {
    page = await open(browser, name, { config: { layout: "full" } });
    const text = await page.text();
    for (const part of parts) assert.ok(text.includes(part), `${name}: "${part}" fehlt in\n${text}`);
    assert.ok(!text.includes("Fremd"));
    if (["bereit", "weg", "fertig"].includes(name)) assert.ok(!text.includes("Stopp"), name);
    await done(page);
  }
  // Ende nach Mitternacht
  STATES.nachts = { ...base, "sensor.remaining_time": ["500"], "sensor.end_time": ["2026-03-15T00:42:00+00:00"] };
  page = await open(browser, "nachts", { config: { layout: "full" } });
  for (const part of ["01:42 Uhr", "Morgen, in 8:20 h"]) assert.ok((await page.text()).includes(part), part);
  await page.shot("nachts");
  await done(page);

  // Kachel, eingebautes Popup, Tasten
  for (const name of Object.keys(STATES)) {
    page = await open(browser, name);
    await page.shot(`kachel-${name}`);
    await done(page);
  }
  page = await open(browser, "druckt");
  await page.click("button.compact");
  await page.waitForTimeout(250);
  await page.shot("popup");
  await page.click("dialog [data-do=pause]");
  await page.click("dialog [data-do=light]");
  const calls = () => page.evaluate(() => window.calls);
  assert.deepEqual(await calls(), [["button", "press", { entity_id: "button.test_pause" }], ["light", "toggle", { entity_id: "light.test_chamber_light" }]]);

  // Stopp braucht zwei Tipps, ein Doppeltipp reicht nicht, und die Frage verfällt.
  await page.dblclick("dialog [data-do=stop]");
  assert.ok((await page.text()).includes("Wirklich?"));
  assert.equal((await calls()).length, 2);
  await page.shot("wirklich");
  await page.clock.runFor(4100);
  assert.ok(!(await page.text()).includes("Wirklich?"));
  await page.click("dialog [data-do=stop]");
  await page.clock.runFor(700);
  await page.click("dialog [data-do=stop]");
  assert.deepEqual((await calls())[2], ["button", "press", { entity_id: "button.test_stop" }]);

  // Neue Werte während eines Tipps verschlucken ihn nicht.
  const box = await page.locator("dialog [data-do=light]").boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.evaluate((data) => { window.card.hass = window.build(data); }, { ...base, "sensor.progress": ["46"], "sensor.nozzle_temperature": ["218"] });
  await page.mouse.up();
  assert.equal((await calls()).length, 4);
  await page.clock.runFor(200);
  assert.ok((await page.text()).includes("46 %"));

  // Mehr-Infos schließen erst das Popup, sonst lägen sie dahinter.
  await page.click("dialog .frame");
  assert.equal(await page.isOpen(), false);
  assert.deepEqual(await page.evaluate(() => window.more), ["camera.test_camera"]);
  await done(page);

  // Kamerabild: wird regelmäßig neu geladen, aber nicht, wenn es verborgen ist.
  page = await open(browser, "druckt", { config: { layout: "full" } });
  // Erst zählen, wenn das erste Bild da ist, auch auf langsamen Rechnern.
  await page.waitForSelector(".live .picture:not([hidden])");
  let shots = 0;
  page.on("request", (r) => { if (r.url().includes("kamera")) shots += 1; });
  await page.clock.runFor(10500);
  await page.waitForTimeout(100);
  assert.equal(shots, 1);
  await page.evaluate(() => { document.getElementById("root").style.display = "none"; });
  await page.clock.runFor(30000);
  assert.equal(shots, 1);
  // Beim Wiederöffnen kommt sofort ein neues Bild, nicht erst mit dem nächsten Takt.
  await page.clock.pauseAt(new Date(NOW.getTime() + 3600e3));
  await page.evaluate(() => { document.getElementById("root").style.cssText = "position:fixed;top:0"; });
  await page.waitForTimeout(150).catch(() => {});
  assert.equal(shots, 2);
  await done(page);

  // Link zu BamBuddy: immer, oder nur über eine interne Adresse von Home Assistant.
  const link = async (host, link_local_only) => {
    page = await open(browser, "druckt", { host, config: { layout: "full", link_local_only } });
    const count = await page.locator("[data-do=web]").count();
    if (count) {
      await page.evaluate(() => { window.open = (...a) => { window.opened = a; }; });
      await page.click("[data-do=web]");
      assert.deepEqual(await page.evaluate(() => window.opened), ["http://192.168.1.5:8000", "_blank", "noreferrer"]);
    }
    await done(page);
    return count === 1;
  };
  assert.equal(await link("ha.test", undefined), true);
  assert.equal(await link("ha.test", true), false);
  for (const host of ["zuhause.test:8123", "192.168.1.5:8123", "homeassistant.local:8123", "homeassistant:8123", "[fd12::5]:8123"]) {
    assert.equal(await link(host, true), true, host);
  }
  for (const host of ["172.99.0.1", "10.example.test", "192.168.example.test"]) {
    assert.equal(await link(host, true), false, host);
  }

  // Eigene Aktion und Link
  page = await open(browser, "druckt", { config: { hash: "#drucker-karte", tap_action: { action: "navigate", navigation_path: "#drucker" } } });
  await page.evaluate(() => document.addEventListener("hass-action", (e) => (window.action = e.detail)));
  await page.click("button.compact");
  assert.equal(await page.evaluate(() => window.action.config.tap_action.navigation_path), "#drucker");
  assert.equal(await page.isOpen(), false);
  await page.evaluate(() => { location.hash = "#drucker-karte"; });
  await page.waitForTimeout(80);
  assert.equal(await page.isOpen(), true);
  await page.click("dialog [data-do=close]");
  await page.waitForTimeout(80);
  assert.deepEqual([await page.isOpen(), await page.evaluate(() => location.hash)], [false, ""]);
  await done(page);

  // Einfarbig, ohne Rand, ohne AMS, Englisch, fremde Texte
  page = await open(browser, "druckt", { config: { layout: "full", colors: "single", border: false } });
  await page.shot("einfarbig");
  assert.equal(await page.evaluate(() => getComputedStyle(window.card.shadowRoot.querySelector("ha-card")).borderTopWidth), "0px");
  await done(page);
  page = await open(browser, "druckt", { config: { layout: "full" }, slots: [], language: "en" });
  assert.ok((await page.text()).includes("Done in 1:20 h"));
  assert.equal(await page.locator(".spool").count(), 1);
  await done(page);
  STATES.boese = { ...base, "sensor.current_print": ['<img src=x onerror="window.pwned=1">'] };
  page = await open(browser, "boese", { config: { layout: "full" } });
  assert.equal(await page.evaluate(() => window.pwned), undefined);
  assert.equal(await page.evaluate(() => { try { window.card.setConfig({ layout: "x" }); return "ok"; } catch { return "abgelehnt"; } }), "abgelehnt");
  await done(page);

  await browser.close();
  console.log("Alle Prüfungen bestanden");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
