# Worktime Card

Karte für Home Assistant, die Arbeitszeiten aus einem Kalender anzeigt und bearbeitbar macht.

- Beginn, Ende, Pausen und Arbeitszeit für jeden Tag
- Zeitleiste für heute mit Arbeit, Pausen, Rest bis zum Soll und Überstunden
- Plus und Minus je Tag, Woche und Monat
- Beginn, Ende und Pausen korrigieren, Zeiten nachtragen und löschen
- Urlaub aus Kalendern anzeigen, Krankheitstage eintragen, ändern und löschen
- Angezeigten Monat als Excel-Datei speichern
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
| `today_entity` | `sensor.arbeitszeit_tagesverlauf` | Attribute `bloecke` (`ort`, `von`, `bis`), `pausen` (`von`, `bis`) und `soll_ende`, jeweils als Unix-Zeit. Ein laufender Block hat `bis: null`. |
| `today_total_entity` | `sensor.arbeitszeit_auswertung` | Arbeitszeit heute in Stunden. Optionales Attribut `krank_heute`: davon an einem Krankheitstag gearbeitet |
| `today_balance_entity` | `sensor.arbeitszeit_saldo_heute` | Plus/Minus heute in Stunden, für die Zeitleiste |
| `running_start_entity` | `input_datetime.arbeitsblock_beginn` | Beginn des laufenden Blocks |
| `workday_calendar` | `calendar.workday_sensor_kalender` | Kalender der Arbeitstage, um Feiertage zu erkennen |
| `absence_calendars` | leer | Kalender mit Urlaubseinträgen |
| `absence_match` | `[urlaub]` | Wörter, die alle im Titel eines Urlaubseintrags stehen müssen |
| `sick_title` | `Krank` | Titel, unter dem Krankheitstage gespeichert werden |
| `free_days` | leer | Zusätzliche freie Tage jedes Jahres als `MM-TT`, zum Beispiel `'12-24'` |

## Krankheit

Krankheitstage speichert die Karte als ganztägige Einträge im Kalender aus `calendar`. Sie bleiben damit in Home Assistant. Der Sensor für die Solltage muss diese Einträge berücksichtigen. Damit ein Krankheitstag mit ±0 zählt, muss der Sensor aus `balance_entity` für ihn auch dann 0 melden, wenn an dem Tag gearbeitet wurde.

## Excel-Export

Der Excel-Knopf neben dem Plus speichert den angezeigten Monat als `.xlsx`, mit einer Zeile je Tag und einer Summenzeile. Ein laufender Tag steht in der Liste, zählt aber noch nicht mit. Die Datei nutzt das Datumssystem 1904, weil Excel negative Zeiten sonst nicht anzeigt.

## Pausen

Eine Pause wird als Lücke zwischen zwei Kalendereinträgen gespeichert. Trägst du eine Pause ein, teilt die Karte den Arbeitsblock an dieser Stelle.

Die Karte rechnet Sollzeit und Pausenabzug nicht selbst aus, sondern zeigt die Werte der Sensoren. Nach einer Änderung löst sie das Ereignis `arbeitszeit_aktualisiert` aus, damit die Sensoren neu rechnen können.
