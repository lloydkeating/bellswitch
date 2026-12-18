// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import {InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';

import {OFF, appKeyFor, groupOf} from '../shared/catalog.js';
import {judge} from '../shared/policy.js';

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

        if (!allow && mode !== OFF && this._state.policy.dismissMuted)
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
