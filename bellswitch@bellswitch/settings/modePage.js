// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {GROUPS, URGENT, extraApps, groupLabel} from '../shared/catalog.js';

const OVERRIDE_CHOICES = [
    ['', 'Use category'],
    ['allow', 'Always allow'],
    ['block', 'Always block'],
];
const RULE_ACTIONS = [
    ['allow', 'Allow'],
    ['block', 'Block'],
];
const NEW_RULE = () => ({app: 'google-chrome', title: '', body: '', regex: 'false', action: 'allow'});

/** Settings for one mode: groups, per-app overrides, text rules. */
export const ModePage = GObject.registerClass(
class ModePage extends Adw.PreferencesPage {
    constructor(settings, mode, apps) {
        super({name: mode.key, title: mode.label, icon_name: mode.icon});
        this._settings = settings;
        this._mode = mode;
        this._apps = apps;

        this.add(this._groupsSection());
        this.add(this._overridesSection());
        this.add(this._rulesSection());
    }

    /** Replace this mode's entry in a per-mode dictionary setting. */
    _store(key, signature, value) {
        const perMode = this._settings.get_value(key).deepUnpack();
        perMode[this._mode.key] = value;
        this._settings.set_value(key, new GLib.Variant(signature, perMode));
    }

    _read(key, fallback) {
        return this._settings.get_value(key).deepUnpack()[this._mode.key] ?? fallback;
    }

    _groupsSection() {
        const section = new Adw.PreferencesGroup({
            title: 'Categories',
            description: `Apps in a ticked category may show banners in ${this._mode.label} mode. ` +
                'An app’s category comes from its .desktop file.',
        });

        const ticked = new Set(this._read('allowed-groups', []));
        const entries = [
            {key: URGENT, label: 'Urgent', hint: 'Critical notifications from any app, such as calls or low battery'},
            ...GROUPS.map(g => ({key: g.key, label: g.label, hint: this._appNamesIn(g.key) || g.hint})),
        ];
        const order = entries.map(e => e.key);

        for (const entry of entries) {
            const tick = new Gtk.CheckButton({active: ticked.has(entry.key), valign: Gtk.Align.CENTER});
            tick.connect('toggled', () => {
                if (tick.active)
                    ticked.add(entry.key);
                else
                    ticked.delete(entry.key);
                this._store('allowed-groups', 'a{sas}', order.filter(k => ticked.has(k)));
            });
            const row = new Adw.ActionRow({use_markup: false, title: entry.label, subtitle: entry.hint, activatable_widget: tick});
            row.add_prefix(tick);
            section.add(row);
        }
        return section;
    }

    _appNamesIn(groupKey) {
        return this._apps.filter(app => app.group === groupKey).map(app => app.name).join(', ');
    }

    _overridesSection() {
        const section = new Adw.PreferencesGroup({
            title: 'App Overrides',
            description: 'Always allow or always block one app in this mode, whatever its category or the text rules say. ' +
                'Apps show up here once they have sent a notification.',
        });

        const overrides = this._read('app-overrides', {});
        for (const app of this._apps) {
            const row = new Adw.ComboRow({
                use_markup: false,
                title: app.name,
                subtitle: extraApps(this._mode.key).some(extra => extra.key === app.key)
                    ? `${groupLabel(app.group)}, but shown in ${this._mode.label} unless blocked here`
                    : groupLabel(app.group),
                model: Gtk.StringList.new(OVERRIDE_CHOICES.map(([, label]) => label)),
                selected: Math.max(0, OVERRIDE_CHOICES.findIndex(([value]) => value === (overrides[app.key] ?? ''))),
            });
            row.add_prefix(new Gtk.Image({gicon: app.icon, icon_size: Gtk.IconSize.LARGE}));
            row.connect('notify::selected', () => {
                const [value] = OVERRIDE_CHOICES[row.selected];
                if (value)
                    overrides[app.key] = value;
                else
                    delete overrides[app.key];
                this._store('app-overrides', 'a{sa{ss}}', overrides);
            });
            section.add(row);
        }

        if (this._apps.length === 0)
            section.add(new Adw.ActionRow({title: 'No app has sent a notification yet', sensitive: false}));
        return section;
    }

    _rulesSection() {
        this._rulesBox = new Adw.PreferencesGroup({
            title: 'Text Rules',
            description: 'Chrome web apps such as Mattermost and WhatsApp all arrive as Google Chrome; tell them apart ' +
                'by text instead (Chrome starts the body with the site address). Case is ignored and the first ' +
                'matching rule wins.',
        });

        const add = new Gtk.Button({
            icon_name: 'list-add-symbolic',
            tooltip_text: 'Add Rule',
            valign: Gtk.Align.CENTER,
            css_classes: ['flat'],
        });
        add.connect('clicked', () => {
            this._rules.push(NEW_RULE());
            this._saveRules();
            this._drawRules(this._rules.length - 1);
        });
        this._rulesBox.set_header_suffix(add);

        this._rules = this._read('text-rules', []);
        this._ruleRows = [];
        this._drawRules(-1);
        return this._rulesBox;
    }

    _saveRules() {
        this._store('text-rules', 'a{saa{ss}}', this._rules.map(rule => ({
            app: String(rule.app ?? ''),
            title: String(rule.title ?? ''),
            body: String(rule.body ?? ''),
            regex: rule.regex === 'true' ? 'true' : 'false',
            action: rule.action === 'block' ? 'block' : 'allow',
        })));
    }

    _drawRules(openIndex) {
        for (const row of this._ruleRows)
            this._rulesBox.remove(row);
        this._ruleRows = this._rules.length
            ? this._rules.map((rule, i) => this._ruleRow(rule, i === openIndex))
            : [new Adw.ActionRow({title: 'No text rules', sensitive: false})];
        for (const row of this._ruleRows)
            this._rulesBox.add(row);
    }

    _appTargets(rule) {
        const targets = [['', 'Any app'], ...this._apps.map(app => [app.key, app.name])];
        if (rule.app && !targets.some(([key]) => key === rule.app))
            targets.push([rule.app, rule.app]);
        return targets;
    }

    _ruleRow(rule, open) {
        const targets = this._appTargets(rule);
        const row = new Adw.ExpanderRow({use_markup: false, expanded: open});

        const describe = () => {
            const wants = [];
            if (rule.title?.trim())
                wants.push(`title has “${rule.title.trim()}”`);
            if (rule.body?.trim())
                wants.push(`body has “${rule.body.trim()}”`);
            const verb = rule.action === 'block' ? 'Block' : 'Allow';
            row.title = wants.length ? `${verb} when ${wants.join(' and ')}` : `${verb} (add text to activate)`;
            row.subtitle = targets.find(([key]) => key === (rule.app ?? ''))?.[1] ?? rule.app;
        };
        const edited = () => {
            describe();
            this._saveRules();
        };

        const action = new Adw.ComboRow({
            title: 'Action',
            model: Gtk.StringList.new(RULE_ACTIONS.map(([, label]) => label)),
            selected: Math.max(0, RULE_ACTIONS.findIndex(([value]) => value === rule.action)),
        });
        action.connect('notify::selected', () => {
            rule.action = RULE_ACTIONS[action.selected][0];
            edited();
        });
        row.add_row(action);

        const target = new Adw.ComboRow({
            title: 'App',
            model: Gtk.StringList.new(targets.map(([, label]) => label)),
            selected: Math.max(0, targets.findIndex(([key]) => key === (rule.app ?? ''))),
        });
        target.connect('notify::selected', () => {
            rule.app = targets[target.selected][0];
            edited();
        });
        row.add_row(target);

        for (const [field, label] of [['title', 'Title contains'], ['body', 'Body contains']]) {
            const entry = new Adw.EntryRow({title: label, text: rule[field] ?? ''});
            // Save on every keystroke ("changed" is the Gtk.Editable signal).
            entry.connect('changed', () => {
                rule[field] = entry.text;
                edited();
            });
            row.add_row(entry);
        }

        const regex = new Adw.SwitchRow({
            title: 'Regular expressions',
            subtitle: 'Read the texts above as regular expressions',
            active: rule.regex === 'true',
        });
        regex.connect('notify::active', () => {
            rule.regex = regex.active ? 'true' : 'false';
            edited();
        });
        row.add_row(regex);

        const remove = new Gtk.Button({
            label: 'Remove Rule',
            halign: Gtk.Align.END,
            valign: Gtk.Align.CENTER,
            css_classes: ['destructive-action'],
        });
        remove.connect('clicked', () => {
            this._rules.splice(this._rules.indexOf(rule), 1);
            this._saveRules();
            this._drawRules(-1);
        });
        const removeRow = new Adw.ActionRow();
        removeRow.add_suffix(remove);
        row.add_row(removeRow);

        describe();
        return row;
    }
});
