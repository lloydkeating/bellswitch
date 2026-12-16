// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {MODES} from '../shared/catalog.js';
import {summarize} from '../shared/policy.js';

const MUTED_CHOICES = [
    ['keep', 'Keep quietly in the list'],
    ['dismiss', 'Dismiss'],
];

/** First page: which mode is active, and what happens to held-back notifications. */
export const ModesPage = GObject.registerClass(
class ModesPage extends Adw.PreferencesPage {
    constructor(settings) {
        super({name: 'modes', title: 'Modes', icon_name: 'preferences-system-notifications-symbolic'});
        this._settings = settings;
        this._radios = new Map();
        this._rows = new Map();

        const list = new Adw.PreferencesGroup({
            title: 'Modes',
            description: 'Choose the mode here or from the Notifications tile in Quick Settings. ' +
                'Clicking the tile itself switches Focus on, and back to the mode before it.',
        });
        this.add(list);

        let leader = null;
        for (const mode of MODES) {
            const radio = new Gtk.CheckButton({valign: Gtk.Align.CENTER, group: leader});
            leader ??= radio;
            radio.connect('toggled', () => {
                if (radio.active)
                    settings.set_string('active-mode', mode.key);
            });

            const row = new Adw.ActionRow({use_markup: false, title: mode.label, activatable_widget: radio});
            row.add_prefix(new Gtk.Image({icon_name: mode.icon}));
            row.add_suffix(radio);
            list.add(row);

            this._radios.set(mode.key, radio);
            this._rows.set(mode.key, row);
        }

        const muted = new Adw.PreferencesGroup({title: 'Held-back Notifications'});
        this.add(muted);
        const choice = new Adw.ComboRow({
            use_markup: false,
            title: 'When a mode does not let one through',
            subtitle: 'Off always keeps them in the list, like Do Not Disturb',
            model: Gtk.StringList.new(MUTED_CHOICES.map(([, label]) => label)),
        });
        choice.selected = Math.max(0, MUTED_CHOICES.findIndex(([nick]) => nick === settings.get_string('muted-handling')));
        choice.connect('notify::selected', () => settings.set_string('muted-handling', MUTED_CHOICES[choice.selected][0]));
        muted.add(choice);

        const watchers = [
            settings.connect('changed::active-mode', () => this._showActive()),
            settings.connect('changed::allowed-groups', () => this._showSummaries()),
        ];
        this.connect('destroy', () => watchers.forEach(id => settings.disconnect(id)));
        this._showActive();
        this._showSummaries();
    }

    _showActive() {
        this._radios.get(this._settings.get_string('active-mode'))?.set_active(true);
    }

    _showSummaries() {
        const groups = this._settings.get_value('allowed-groups').deepUnpack();
        for (const [key, row] of this._rows)
            row.subtitle = summarize(key, groups);
    }
});
