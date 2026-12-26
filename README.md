# Worktime Card

A Home Assistant card that shows working hours from a calendar and lets you edit them.

- Start, end, breaks and worktime for every day
- Timeline of today with work, breaks, time left until the target, and overtime
- Balance per day, week and month
- Correct start, end and breaks, add missing entries and delete them
- Show vacation from calendars; add, change and delete sick days
- Save the month shown as an Excel file
- Second card for the time account: running balance, its history, and plus or minus per week or month
- Change your worktime settings in a dialog, optionally behind a PIN
- English and German, following your Home Assistant language
- Follows the Home Assistant theme, light and dark

## Installation

In Home Assistant, go to **Settings > Marketplace**, add this repository as a custom repository of the category "Dashboard" and install it.

## Configuration

```yaml
type: custom:worktime-card
calendar: calendar.worktime
locations:
  Home office: mdi:home-account
  Office: mdi:office-building
absence_calendars:
  - calendar.vacation
```

| Option | Default | Description |
|---|---|---|
| `calendar` | `calendar.worktime` | Local calendar with the work blocks. The event title is the location. |
| `locations` | Home office, Office | Work locations with their icon |
| `balance_entity` | `sensor.worktime_daily_balance` | Attribute `days`: list of `[date, balance in minutes, worktime in minutes]` |
| `target_entity` | `sensor.worktime_target_month` | Attribute `target_days`: list of the days that have a target worktime |
| `today_entity` | `sensor.worktime_timeline` | Attributes `blocks` (`location`, `start`, `end`), `breaks` (`start`, `end`) and `target_end`, all in Unix time. A running block has `end: null`. |
| `today_total_entity` | `sensor.worktime_today` | Worktime today in hours. Optional attribute `sick_today`: the part worked on a sick day |
| `today_balance_entity` | `sensor.worktime_balance_today` | Balance of today in hours, for the timeline |
| `running_start_entity` | `input_datetime.worktime_block_start` | Start of the running block |
| `running_location_entity` | `input_text.worktime_block_location` | Location of the open block, empty when there is none. After work ends, the block stays visible until it is written to the calendar. |
| `workday_calendar` | `calendar.workday_sensor_calendar` | Calendar of the workdays, used to detect public holidays |
| `absence_calendars` | empty | Calendars with vacation events |
| `absence_match` | `[vacation]` | Words that must all appear in the title of a vacation event |
| `sick_title` | `Sick` | Title under which sick days are saved |
| `free_days` | empty | Additional days off every year as `MM-DD`, for example `'12-24'` |
| `refresh_event` | `worktime_updated` | Event fired after a change, so that the sensors can recalculate |
| `attributes` | see above | Maps attribute names if your sensors use different ones, for example `target_days: my_days` |
| `settings` | empty | `input_number` and `input_datetime` entities to change in the settings dialog, as entity ID or as `entity` and `name`. The gear button appears only if this is set. |
| `settings_pin_entity` | empty | `input_text` that stores the PIN for the settings dialog. Without it, the dialog opens without a PIN. |
| `title` | Worktime | First part of the Excel file name |

## Time account card

```yaml
type: custom:worktime-account-card
balance_entity: sensor.worktime_daily_balance
start_balance_entity: input_number.worktime_start_balance
day_length_entity: input_number.worktime_target_per_day
limit: 40
```

| Option | Default | Description |
|---|---|---|
| `balance_entity` | `sensor.worktime_daily_balance` | Same sensor as above. The card adds up the daily balances, so the account covers the days this sensor lists. |
| `start_balance_entity` | empty | `input_number` with the balance in hours before the first day |
| `day_length_entity` | empty | `input_number` with the hours of one workday. From one workday up, the balance at the top is then shown as workdays plus hours and minutes, with the hours next to the heading. |
| `limit` | empty | Draws a line at this balance in hours, for example `40` |
| `attributes` | see above | Only `days` is used |
| `title` | Time account | Heading |

The colors can be changed in a theme with `worktime-work-color` and `worktime-minus-color`.

## Sick days

The card saves sick days as all-day events in the calendar set in `calendar`, so they stay in Home Assistant. The sensor for the target days has to take these events into account. For a sick day to count as ±0, the sensor in `balance_entity` has to report 0 for it even if you worked on that day.

## Excel export

The Excel button next to the plus saves the month shown as `.xlsx`, with one row per day and a total row. A running day is listed but not counted yet. The file uses the 1904 date system, because Excel does not show negative times otherwise.

## Settings dialog

```yaml
settings:
  - entity: input_number.worktime_target_per_day
    name: Target per day
  - input_datetime.worktime_count_from
settings_pin_entity: input_text.worktime_settings_pin
```

For the PIN, create a text helper with a maximum length of 255. The first person to open the settings chooses the PIN, and it can be changed in the dialog. If you forget it, clear the text helper and choose a new one.

The helper stores a salted hash instead of the PIN. The PIN only hides the settings in this card: any Home Assistant user who can open the entities elsewhere can still change them.

## Breaks

A break is saved as a gap between two calendar events. When you add a break, the card splits the work block at that point.

The card does not calculate the target or the break deduction itself. It shows the values of the sensors.
