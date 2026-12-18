// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';

import {DND, appKeyFor, groupOf} from '../shared/catalog.js';
import {judge} from '../shared/policy.js';

/** Icons GNOME Shell gives its own hardware and network alerts. */
const SHELL_ALERT_ICONS = [
    'dialog-password-symbolic', // Wi-Fi, VPN or mobile broadband password needed
    'network-error-symbolic', // connection failed
    'media-removable-symbolic', // drive busy, or safe to remove
    'thunderbolt-symbolic',
];

/** Icon of the shell's "System" source: the first before 46.8 and 47.3, the second since. */
const SYSTEM_SOURCE_ICONS = ['emblem-system-symbolic', 'cog-wheel-symbolic'];

/**
 * Is this app-less notification one of GNOME Shell's own hardware or network
 * alerts?
 *
 * They all come from the shell's "System" source, unlike screenshots, which
 * have their own. That source also carries other messages, such as "pinned to
 * dash" and whatever extensions send with Main.notify(). Those are transient
 * and have no icon; an alert either has one of the icons above or, for "drive
 * connected" and "sign in to network", has no icon but is not transient.
 * The same in GNOME 46-51, and in every language.
 */
function isShellAlert(source, notification) {
    // Check the icon first: getSystemSource() creates the source if there is
    // none, which would leave an empty group in the notification list.
    if (!SYSTEM_SOURCE_ICONS.includes(iconNameOf(source.icon)) || source !== MessageTray.getSystemSource())
        return false;
    return notification.gicon
        ? SHELL_ALERT_ICONS.includes(iconNameOf(notification.gicon))
        : !notification.isTransient;
}

function iconNameOf(icon) {
    return icon instanceof Gio.ThemedIcon ? icon.get_names()[0] : null;
}

/**
 * Decides, per notification, whether it may show a banner in the active mode.
 *
 * GNOME Shell offers no hook for this, so Source.addNotification() (the one
 * entry point shared by freedesktop, portal/GTK and shell notifications) is
 * wrapped with InjectionManager and restored in destroy().
 */
export class BannerGate {
    constructor(state) {
        this._state = state;
        this._groups = new Map();
        this._pendingDismissals = new Set();

        this._apps = Shell.AppSystem.get_default();
        this._apps.connectObject('installed-changed', () => this._groups.clear(), this);

        const gate = this;
        this._injections = new InjectionManager();
        this._injections.overrideMethod(MessageTray.Source.prototype, 'addNotification',
            addNotification => function (notification) {
                gate._admit(this, notification, addNotification);
            });
    }

    destroy() {
        for (const id of this._pendingDismissals)
            GLib.Source.remove(id);
        this._pendingDismissals.clear();
        this._injections.clear();
        this._injections = null;
        this._apps.disconnectObject(this);
        this._apps = null;
        this._groups.clear();
        this._state = null;
    }

    _admit(source, notification, addNotification) {
        const mode = this._state.mode;
        const {allow} = judge(this._state.policy, mode, this._inspect(source, notification));

        // The message tray never shows a banner (or plays a sound) for an
        // already acknowledged notification, but still lists it.
        if (!allow)
            notification.acknowledged = true;
        addNotification.call(source, notification);

        if (!allow && mode !== DND && this._state.policy.dismissMuted)
            this._dismissSoon(source, notification);
    }

    // Close on the next idle so the sender already knows the notification's
    // id when NotificationClosed arrives.
    _dismissSoon(source, notification) {
        const id = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._pendingDismissals.delete(id);
            const {DISMISSED} = MessageTray.NotificationDestroyedReason;
            if (source.notifications.includes(notification))
                notification.destroy(DISMISSED);
            return GLib.SOURCE_REMOVE;
        });
        this._pendingDismissals.add(id);
    }

    _inspect(source, notification) {
        // Notifications from a known app carry a NotificationApplicationPolicy
        // whose id is the desktop id without ".desktop".
        const desktopId = source.policy instanceof MessageTray.NotificationApplicationPolicy
            ? source.policy.id
            : null;
        return {
            app: desktopId ? appKeyFor(desktopId) : '',
            group: desktopId ? this._groupFor(desktopId) : 'other',
            critical: notification.urgency === MessageTray.Urgency.CRITICAL,
            shellAlert: !desktopId && isShellAlert(source, notification),
            title: notification.title ?? '',
            body: notification.body ?? '',
        };
    }

    _groupFor(desktopId) {
        let group = this._groups.get(desktopId);
        if (group === undefined) {
            const info = this._apps.lookup_app(`${desktopId}.desktop`)?.get_app_info();
            group = groupOf(desktopId, info?.get_categories());
            this._groups.set(desktopId, group);
        }
        return group;
    }
}
