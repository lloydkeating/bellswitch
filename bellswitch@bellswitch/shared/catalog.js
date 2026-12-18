// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.
//
// Loaded by both the shell (extension.js) and the settings window (prefs.js),
// so it only uses plain JavaScript.

export const ALL = 'all';
export const HOME = 'home';
export const WORK = 'work';
export const FOCUS = 'focus';
/** Do Not Disturb. Still stored as 'off', its old name, so saved settings keep working. */
export const DND = 'off';

/** Menu order. `bundled` icons live in icons/, the rest come from the icon theme. */
export const MODES = [
    {key: ALL, label: 'All notifications', icon: 'preferences-system-notifications-symbolic', bundled: false},
    {key: HOME, label: 'Home', icon: 'user-home-symbolic', bundled: false},
    {key: WORK, label: 'Work', icon: 'bellswitch-work-symbolic', bundled: true},
    {key: FOCUS, label: 'Focus', icon: 'bellswitch-focus-symbolic', bundled: true},
    {key: DND, label: 'Do Not Disturb', icon: 'notifications-disabled-symbolic', bundled: false},
];

/** Modes with their own settings page; the other two have nothing to configure. */
export const TUNABLE_MODES = [HOME, WORK, FOCUS];

export const URGENT = 'urgent';

/**
 * Senders a mode lets through although their group may be held back.
 * App overrides and text rules still come first.
 *
 * `apps` are app keys. `shellAlerts` adds GNOME Shell's own alerts, which come
 * without an app (see isShellAlert() in shell/bannerGate.js). `group` is the
 * group that has to be ticked for the whole entry to show anyway.
 */
const EXTRAS = {
    [WORK]: [
        // Alarms and timers. Clocks sends them as high priority, not urgent.
        {label: 'Clocks', group: 'other', apps: ['org-gnome-clocks']},
        {
            label: 'System alerts',
            group: 'system',
            apps: [
                'gnome-power-panel', // low battery, running on UPS
                'gnome-printers-panel', // printer problems, job finished
                'gnome-wellbeing-panel', // break reminders, screen time limit
                'org-gnome-goa-daemon', // Online Accounts: failed to sign in (no app id before GNOME 50)
            ],
            shellAlerts: true,
        },
    ],
};

export function extras(mode) {
    return EXTRAS[mode] ?? [];
}

/** Is this one of the mode's extras? `item` needs `app`, and `shellAlert` if it is one. */
export function isExtra(mode, item) {
    return extras(mode).some(extra =>
        extra.apps.includes(item.app) || (extra.shellAlerts && item.shellAlert));
}

/**
 * Friendly app groups built from freedesktop Categories=. An app joins the
 * first group, in this order, that shares a category with its .desktop file.
 */
export const GROUPS = [
    {key: 'email', label: 'Email', categories: ['Email'], hint: 'Mail apps, such as Evolution'},
    {key: 'calendar', label: 'Calendar', categories: ['Calendar'], hint: 'Calendar and reminder apps'},
    {key: 'chat', label: 'Chat', categories: ['Chat', 'InstantMessaging', 'IRCClient'], hint: 'Messaging apps, such as Mattermost or ZapZap'},
    {key: 'todo', label: 'To-do and Projects', categories: ['ProjectManagement'], hint: 'Task and project apps'},
    {key: 'calls', label: 'Calls', categories: ['Telephony', 'VideoConference'], hint: 'Phone and video call apps'},
    {key: 'web', label: 'Web Browsers', categories: ['WebBrowser'], hint: 'Browsers, including Chrome web apps no text rule matched'},
    {key: 'system', label: 'System', categories: ['System', 'Settings', 'PackageManager', 'HardwareSettings', 'Security'], hint: 'Updates, settings and system tools'},
    {key: 'other', label: 'Other Apps', categories: [], hint: 'Every other app, and notifications without an app'},
];

/**
 * Mail and calendar senders whose .desktop file does not say what they are,
 * by desktop id (no ".desktop"). They join this group, whatever Categories= says.
 */
const GROUP_BY_ID = new Map([
    // Evolution Data Server's background process: sends the reminders for
    // GNOME Calendar and Evolution. Hidden, with an empty Categories=.
    ['org.gnome.Evolution-alarm-notify', 'calendar'],
    // Mail, calendar and contacts in one app, but filed under Graphics.
    ['io.github.billsecond.mailcraft', 'email'],
]);

export function modeInfo(key) {
    return MODES.find(mode => mode.key === key) ?? MODES.find(mode => mode.key === WORK);
}

export function groupLabel(key) {
    return GROUPS.find(group => group.key === key)?.label ?? key;
}

/**
 * Which group an app falls into.
 *
 * @param {string} desktopId e.g. "org.gnome.Evolution" (no ".desktop")
 * @param {string|null|undefined} categories its Categories=, e.g. "Network;Email;"
 */
export function groupOf(desktopId, categories) {
    const known = GROUP_BY_ID.get(desktopId);
    if (known)
        return known;

    const tags = new Set((categories ?? '').split(';').filter(Boolean));
    for (const group of GROUPS) {
        if (group.categories.some(tag => tags.has(tag)))
            return group.key;
    }
    return 'other';
}

/**
 * The key GNOME uses for an app in org.gnome.desktop.notifications
 * application-children: lower case, anything but a-z, 0-9 and "-" becomes
 * "-", and runs of "-" collapse.
 *
 * @param {string} desktopId e.g. "org.gnome.Evolution" (no ".desktop")
 */
export function appKeyFor(desktopId) {
    let key = '';
    for (const ch of desktopId.toLowerCase())
        key += /[a-z0-9-]/.test(ch) ? ch : '-';
    return key.replace(/-{2,}/g, '-');
}
