// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {BannerGate} from './shell/bannerGate.js';
import {ModeIndicator} from './shell/modeTile.js';
import {ModeState} from './shell/modeState.js';

export default class Bellswitch extends Extension {
    enable() {
        this._state = new ModeState(this.getSettings());
        this._gate = new BannerGate(this._state);
        this._indicator = new ModeIndicator(this, this._state);
    }

    disable() {
        this._indicator.destroy();
        this._gate.destroy();
        this._state.destroy();
        this._indicator = this._gate = this._state = null;
    }
}
