// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Gio from 'gi://Gio';

import {groupOf} from '../shared/catalog.js';

// GLib 2.86 moved DesktopAppInfo into GioUnix; older GNOME keeps it in Gio.
const GioUnix = await import('gi://GioUnix').then(m => m.default).catch(() => null);
const DesktopAppInfo = GioUnix?.DesktopAppInfo ?? Gio.DesktopAppInfo;

const APP_SCHEMA = 'org.gnome.desktop.notifications.application';
const APP_PATH = key => `/org/gnome/desktop/notifications/application/${key}/`;

/**
 * Apps GNOME has seen notifying (the list Settings > Notifications shows),
 * sorted by name. Apps whose .desktop file is gone are skipped.
 *
 * @returns {{key: string, name: string, icon: Gio.Icon|null, group: string}[]}
 */
export function notifyingApps() {
    const keys = new Gio.Settings({schema_id: 'org.gnome.desktop.notifications'})
        .get_strv('application-children');

    const found = [];
    for (const key of keys) {
        const perApp = new Gio.Settings({schema_id: APP_SCHEMA, path: APP_PATH(key)});
        const desktopFile = perApp.get_string('application-id') || `${key}.desktop`;
        const info = DesktopAppInfo.new(desktopFile);
        if (info) {
            found.push({
                key,
                name: info.get_display_name() || info.get_name(),
                icon: info.get_icon(),
                group: groupOf(desktopFile.replace(/\.desktop$/, ''), info.get_categories()),
            });
        }
    }
    found.sort((a, b) => a.name.localeCompare(b.name));
    return found;
}
