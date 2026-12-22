# Worktime Card

Karte für Home Assistant, die Arbeitszeiten aus einem Kalender anzeigt und bearbeitbar macht.

- Beginn, Ende, Pausen und Arbeitszeit für jeden Tag
- Plus und Minus je Tag, Woche und Monat
- Beginn, Ende und Pausen korrigieren, Zeiten nachtragen und löschen
- Folgt dem Theme von Home Assistant, hell und dunkel

## Installation

In Home Assistant unter **Einstellungen > Marketplace** dieses Repository als eigenes Repository der Kategorie „Dashboard“ hinzufügen und installieren.

## Konfiguration

```yaml
type: custom:worktime-card
calendar: calendar.arbeitszeit
locations:
  Homeoffice: mdi:home-account
  Büro: mdi:office-building
absence_calendars:
  - calendar.urlaub
```

| Option | Standard | Bedeutung |
|---|---|---|
| `calendar` | `calendar.arbeitszeit` | Lokaler Kalender mit den Arbeitsblöcken. Der Titel ist der Arbeitsort. |
| `locations` | Homeoffice, Büro | Arbeitsorte mit Symbol |
| `balance_entity` | `sensor.arbeitszeit_tagessaldo` | Attribut `tage`: Liste aus `[Datum, Plus/Minus in Minuten, Arbeitszeit in Minuten]` |
| `target_entity` | `sensor.arbeitszeit_soll_monat` | Attribut `solltage`: Liste der Tage mit Sollarbeitszeit |
| `today_entity` | `sensor.arbeitszeit_tagesverlauf` | Attribute `bloecke` (`ort`, `von`, `bis`) und `soll_ende`, jeweils als Unix-Zeit. Ein laufender Block hat `bis: null`. |
| `today_total_entity` | `sensor.arbeitszeit_auswertung` | Arbeitszeit heute in Stunden |
| `running_start_entity` | `input_datetime.arbeitsblock_beginn` | Beginn des laufenden Blocks |
| `workday_calendar` | `calendar.workday_sensor_kalender` | Kalender der Arbeitstage, um Feiertage zu erkennen |
| `absence_calendars` | leer | Kalender mit Urlaubseinträgen |
| `absence_match` | `[urlaub]` | Wörter, die alle im Titel eines Urlaubseintrags stehen müssen |

## Pausen

Eine Pause wird als Lücke zwischen zwei Kalendereinträgen gespeichert. Trägst du eine Pause ein, teilt die Karte den Arbeitsblock an dieser Stelle.

Die Karte rechnet Sollzeit und Pausenabzug nicht selbst aus, sondern zeigt die Werte der Sensoren. Nach einer Änderung löst sie das Ereignis `arbeitszeit_aktualisiert` aus, damit die Sensoren neu rechnen können.
