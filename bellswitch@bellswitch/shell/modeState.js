// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Gio from 'gi://Gio';
import {EventEmitter} from 'resource:///org/gnome/shell/misc/signals.js';

import {DND, FOCUS, WORK, modeInfo} from '../shared/catalog.js';
import {readPolicy} from '../shared/policy.js';

const POLICY_KEYS = new Set(['allowed-groups', 'app-overrides', 'text-rules', 'muted-handling']);

/**
 * The active mode, and the link between Do Not Disturb and GNOME's own
 * flag for it (org.gnome.desktop.notifications show-banners), kept in step both ways.
 *
 * Signals: 'changed' (mode key) when the mode changes, 'policy-changed'.
 */
export class ModeState extends EventEmitter {
    constructor(settings) {
        super();
        this._settings = settings;
        this._desktop = new Gio.Settings({schema_id: 'org.gnome.desktop.notifications'});
        this.policy = readPolicy(settings);

        this._settings.connectObject('changed', (_obj, key) => {
            if (key === 'active-mode')
                this._onModeSet();
            else if (POLICY_KEYS.has(key))
                this._onPolicySet();
        }, this);
        this._desktop.connectObject('changed::show-banners', () => this._onDndFlag(), this);

        // A Do Not Disturb switched on while Bellswitch was not running wins.
        if (this.mode !== DND && !this._bannersOn())
            this.select(DND);
        else
            this._onModeSet();
    }

    destroy() {
        this._desktop.disconnectObject(this);
        this._settings.disconnectObject(this);
        this._desktop = null;
        this._settings = null;
    }

    get mode() {
        return modeInfo(this._settings.get_string('active-mode')).key;
    }

    select(key) {
        this._settings.set_string('active-mode', modeInfo(key).key);
    }

    /** What clicking the tile does: into Focus, or back out of it. */
    flipFocus() {
        if (this.mode === FOCUS) {
            const back = this._settings.get_string('mode-before-focus');
            this.select(back === FOCUS ? WORK : back);
        } else {
            this.select(FOCUS);
        }
    }

    _bannersOn() {
        return this._desktop.get_boolean('show-banners');
    }

    _remember(key, value) {
        if (this._settings.get_string(key) !== value)
            this._settings.set_string(key, value);
    }

    _onModeSet() {
        const mode = this.mode;
        if (mode !== FOCUS)
            this._remember('mode-before-focus', mode);
        if (mode !== DND)
            this._remember('mode-before-off', mode);

        const wantBanners = mode !== DND;
        if (this._bannersOn() !== wantBanners)
            this._desktop.set_boolean('show-banners', wantBanners);

        this.emit('changed', mode);
    }

    _onPolicySet() {
        this.policy = readPolicy(this._settings);
        this.emit('policy-changed');
    }

    // Do Not Disturb flipped from somewhere else (another UI, gsettings, ...).
    _onDndFlag() {
        const bannersOn = this._bannersOn();
        if (!bannersOn && this.mode !== DND)
            this.select(DND);
        else if (bannersOn && this.mode === DND)
            this.select(this._settings.get_string('mode-before-off'));
    }
}
