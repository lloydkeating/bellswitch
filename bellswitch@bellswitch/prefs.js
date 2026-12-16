// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Gdk from 'gi://Gdk';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {TUNABLE_MODES, modeInfo} from './shared/catalog.js';
import {notifyingApps} from './settings/appList.js';
import {ModePage} from './settings/modePage.js';
import {ModesPage} from './settings/modesPage.js';

export default class BellswitchPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        // Lets Gtk.Image and the page switcher find the bundled mode icons by name.
        Gtk.IconTheme.get_for_display(Gdk.Display.get_default())
            .add_search_path(this.dir.get_child('icons').get_path());

        const settings = this.getSettings();
        const apps = notifyingApps();

        window.set_default_size(640, 820);
        window.search_enabled = true;
        window.add(new ModesPage(settings));
        for (const key of TUNABLE_MODES)
            window.add(new ModePage(settings, modeInfo(key), apps));

        // Keep the settings object alive as long as the window.
        window.bellswitchSettings = settings;
    }
}
