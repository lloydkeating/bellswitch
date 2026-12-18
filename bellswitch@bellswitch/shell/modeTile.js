// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

import {DND, MODES, modeInfo} from '../shared/catalog.js';

function iconFor(extension, mode) {
    return mode.bundled
        ? Gio.FileIcon.new(extension.dir.get_child('icons').get_child(`${mode.icon}.svg`))
        : Gio.ThemedIcon.new(mode.icon);
}

/** The "Notifications" tile: subtitle = mode, arrow = mode menu, click = Focus on/off. */
const ModeTile = GObject.registerClass(
class ModeTile extends QuickMenuToggle {
    constructor(extension, state) {
        super({
            title: 'Notifications',
            menuButtonAccessibleName: 'Choose notification mode',
        });
        this._extension = extension;
        this._state = state;

        this.menu.setHeader('preferences-system-notifications-symbolic', 'Notifications');

        const choices = new PopupMenu.PopupMenuSection();
        this._choices = MODES.map(mode => {
            const item = new PopupMenu.PopupImageMenuItem(mode.label, iconFor(extension, mode));
            item.connect('activate', () => this._state.select(mode.key));
            choices.addMenuItem(item);
            return [mode.key, item];
        });
        this.menu.addMenuItem(choices);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        const settingsItem = this.menu.addAction('Notification Settings', () => {
            Main.overview.hide();
            Main.panel.closeQuickSettings();
            this._extension.openPreferences();
        });
        settingsItem.visible = Main.sessionMode.allowSettings;
        this.menu._settingsActions[extension.uuid] = settingsItem;

        this.connect('clicked', () => this._state.flipFocus());
        this._state.connectObject('changed', () => this._refresh(), this);
        this._refresh();
    }

    _refresh() {
        const current = modeInfo(this._state.mode);
        for (const [key, item] of this._choices)
            item.setOrnament(key === current.key ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
        this.subtitle = current.label;
        this.gicon = iconFor(this._extension, current);
        this.checked = current.key !== DND;
    }

    destroy() {
        this._state.disconnectObject(this);
        delete this.menu._settingsActions[this._extension.uuid];
        super.destroy();
    }
});

/**
 * Holds the tile, puts it in Quick Settings where Do Not Disturb sits, and
 * hides GNOME's own Do Not Disturb control until destroy(). The hidden control
 * stays bound to show-banners, so it is in the right state when it comes back.
 */
export const ModeIndicator = GObject.registerClass(
class ModeIndicator extends SystemIndicator {
    constructor(extension, state) {
        super();
        this._tile = new ModeTile(extension, state);
        this.quickSettingsItems.push(this._tile);
        this._hidden = [];

        // Quick Settings creates its built-in items asynchronously at startup;
        // the background-apps item comes last.
        const panel = Main.panel.statusArea.quickSettings;
        if (panel._backgroundApps) {
            this._placeIn(panel);
        } else {
            this._readyPoll = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
                if (!panel._backgroundApps)
                    return GLib.SOURCE_CONTINUE;
                this._readyPoll = 0;
                this._placeIn(panel);
                return GLib.SOURCE_REMOVE;
            });
        }
    }

    _placeIn(panel) {
        panel.addExternalIndicator(this);

        // GNOME 49 and later: a Do Not Disturb tile in Quick Settings.
        const dndTile = panel._doNotDisturb?.quickSettingsItems[0];
        if (dndTile) {
            this._tile.get_parent().set_child_below_sibling(this._tile, dndTile);
            this._hidden.push(dndTile);
        }

        // GNOME 46-48: a Do Not Disturb switch, with its label, in the calendar.
        const dndSwitch = Main.panel.statusArea.dateMenu._messageList._dndButton;
        if (dndSwitch) {
            this._hidden.push(dndSwitch);
            for (const neighbour of [dndSwitch.get_previous_sibling(), dndSwitch.get_next_sibling()]) {
                if (neighbour instanceof St.Label)
                    this._hidden.push(neighbour);
            }
        }

        this._hidden.forEach(actor => actor.hide());
    }

    destroy() {
        if (this._readyPoll) {
            GLib.Source.remove(this._readyPoll);
            this._readyPoll = 0;
        }
        this._hidden.forEach(actor => actor.show());
        this._hidden = [];
        this.quickSettingsItems.forEach(item => item.destroy());
        super.destroy();
    }
});
