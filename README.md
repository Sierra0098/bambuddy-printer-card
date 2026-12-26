# BamBuddy Drucker Card

Dashboard-Karte für Home Assistant, die deinen 3D-Drucker zeigt und steuert: klein als Kachel
in der Übersicht oder groß mit Kamerabild, Zeitstrahl, Temperaturen und Filament.

![Große Karte: Druckt, Pausiert, Bereit](docs/gross.png)
![Große Karte im dunklen Theme](docs/dunkel.png)

Klein in der Übersicht:

![Kleine Kachel](docs/klein.png)

Die Bilder zeigen erfundene Daten.

## Voraussetzung

Die Integration [BamBuddy](https://github.com/Spegeli/hacs_bambuddy).

## Installation

**Über HACS:** `https://github.com/Sierra0098/bambuddy-printer-card` als benutzerdefiniertes
Repository vom Typ **Dashboard** hinzufügen, **BamBuddy Drucker Card** herunterladen und die Seite neu laden.

**Von Hand:** `dist/bambuddy-drucker-card.js` in den Ordner `config/www` kopieren und unter
Einstellungen > Dashboards > Ressourcen `/local/bambuddy-drucker-card.js` als
JavaScript-Modul eintragen.

Die Karte heißt `custom:bambuddy-drucker-card`. `custom:bambuddy-printer-card` ist eine andere
Karte, die mit der Integration BamBuddy kommt.

Danach im Dashboard eine Karte hinzufügen und **BamBuddy Drucker** wählen.

## Einstellungen

Alles lässt sich im Karten-Editor einstellen. Drucker und AMS findet die Karte selbst.

| Option | Werte | Standard | Bedeutung |
| --- | --- | --- | --- |
| `layout` | `popup`, `full` | `popup` | Klein als Kachel, oder groß mit allen Details |
| `border` | `true`, `false` | `true` | Äußerer Rand mit Hintergrund |
| `link_local_only` | `true`, `false` | `false` | Link zu BamBuddy nur im Heimnetz zeigen |
| `colors` | `multi`, `single` | `multi` | Bunt (Farbe zeigt den Zustand) oder einfarbig |
| `color` | `"#rrggbb"` oder `[r, g, b]` | `"#5b6bd6"` | Farbe bei `single` |
| `tap_action` | Aktion | eingebautes Popup | Was ein Tipp auf die kleine Kachel öffnet |
| `hash` | `"#name"` | leer | Link, der das eingebaute Popup öffnet |
| `entity` | Sensor | automatisch | Druckstatus-Sensor, nur bei mehreren Druckern nötig |

### Groß in einem eigenen Popup

```yaml
type: vertical-stack
cards:
  - type: custom:bubble-card
    card_type: pop-up
    hash: "#drucker"
    name: 3D-Drucker
    icon: mdi:printer-3d
  - type: custom:bambuddy-drucker-card
    layout: full
    border: false
```

## Gut zu wissen

- **Stopp** und **Platte frei** wirken erst beim zweiten Tipp.
- Das Kamerabild wird alle 10 Sekunden erneuert, solange es zu sehen ist. Ein Tipp öffnet das
  Livebild.
- **BamBuddy** öffnet die Weboberfläche unter der Adresse, die in der Integration eingetragen
  ist. Mit `link_local_only` erscheint die Taste nur, wenn Home Assistant über eine interne Adresse
  geöffnet ist. Die App wechselt zu Hause dorthin, wenn in ihren Einstellungen die interne URL und
  dein WLAN eingetragen sind.
- Ein Tipp auf einen Wert oder eine Spule öffnet die Details von Home Assistant.
- Im Theme lassen sich `drucker-tile-background` und `drucker-popup-background` setzen.

## Entwicklung

```bash
npm install
npx playwright install chromium
npm test
```

## Hinweis

Inoffizielles Projekt, keine Verbindung zu Bambu Lab oder BamBuddy. Lizenz: MIT
