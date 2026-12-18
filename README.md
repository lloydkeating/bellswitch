<img src="assets/bellswitch-logo.svg" width="96" alt="Bellswitch logo">

# Bellswitch

Notification modes for GNOME Shell 46–51. Bellswitch replaces the Do Not Disturb toggle in
Quick Settings with a **Notifications** tile that works like Power Mode: the tile shows the
current mode, its arrow opens a menu to pick another, and clicking the tile itself switches
Focus on (and back to the mode you were in).

## Modes

| Mode | Shows banners for (defaults) |
|------|------------------------------|
| All notifications | Everything, with no filtering: as if Bellswitch were not there |
| Home | Everything except email, calendar, chat and to-do apps |
| Work | Email, calendar, chat, to-do and call apps, GNOME Clocks alarms and timers, system alerts (see below), plus urgent notifications |
| Focus | Urgent notifications (critical ones, calls) and ones with "alerts" in the title, such as a Mattermost #alerts channel |
| Do Not Disturb | Nothing: this is GNOME's own Do Not Disturb, and stays in sync with it |

A notification a mode holds back gets no banner and no sound. It waits quietly in the
notification list, or is dismissed if you prefer that.

## How Bellswitch decides

All notifications and Do Not Disturb have nothing to decide. In Home, Work and Focus, the first of
these that has an answer wins:

1. **App override**: *always allow* or *always block* one app.
2. **Text rules**: words (or a regular expression) in the title or body, optionally for one app.
   Chrome web apps such as Mattermost and WhatsApp all arrive as *Google Chrome*, so these rules
   tell them apart by the site address Chrome puts at the start of the body.
3. **Category**: the app's `Categories=` from its .desktop file, grouped into Email, Calendar,
   Chat, To-do and Projects, Calls, Web Browsers, System and Other Apps, plus *Urgent* for
   critical notifications from any app. A few mail and calendar senders whose .desktop file does
   not say what they are, such as the background process behind GNOME Calendar's reminders, are
   recognised by app ID instead.

Whatever its categories, Work also lets these through unless an app override or text rule blocks them:

- **Clocks**: GNOME Clocks alarms and timers.
- **System alerts**: low battery and running on UPS, Online Accounts sign-in failures (GNOME 50 and
  later; older versions do not say who sent them), printer problems and finished jobs, Wellbeing
  break reminders and screen time limits, and GNOME Shell's own notices about networks (password
  needed, sign-in, connection failed), drives and Thunderbolt. The GNOME Shell ones have no app, so
  only a text rule can block them.

## Settings

Open **Notification Settings** from the tile's menu, or Bellswitch in the Extensions app:

- **Modes**: the active mode, and what happens to held-back notifications.
- **Home**, **Work**, **Focus**: category checkboxes, per-app overrides (every app that has sent
  a notification, with its name and icon) and text rules.

Settings are stored under `org.gnome.shell.extensions.bellswitch`. A weekly schedule is reserved
in the schema but not built yet.

## Install

```
git clone https://github.com/lloydkeating/bellswitch.git
cd bellswitch/bellswitch@bellswitch
gnome-extensions pack --force --extra-source=shared --extra-source=shell \
  --extra-source=settings --extra-source=icons --extra-source=logo.png .
gnome-extensions install --force bellswitch@bellswitch.shell-extension.zip
```

Log out and back in (GNOME Shell only loads new extensions at login), then:

```
gnome-extensions enable bellswitch@bellswitch
```

## License

GPL-3.0-or-later. Copyright (C) 2026 Bellswitch contributors. See [LICENSE](LICENSE).
