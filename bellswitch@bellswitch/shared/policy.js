// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Bellswitch contributors
//
// Generated with AI for personal use.
// Do NOT upload to extensions.gnome.org (EGO) unless you understand JavaScript
// and can maintain this code.

import {ALL, DND, GROUPS, URGENT, extras, isExtra} from './catalog.js';

/** Snapshot of the per-mode settings the filter needs. */
export function readPolicy(settings) {
    const unpack = key => settings.get_value(key).deepUnpack();
    return {
        groups: unpack('allowed-groups'),
        overrides: unpack('app-overrides'),
        rules: unpack('text-rules'),
        dismissMuted: settings.get_string('muted-handling') === 'dismiss',
    };
}

/** Does `text` contain `wanted` (ignoring case), or match it as a regex? */
function textHas(text, wanted, asRegex) {
    if (!asRegex)
        return text.toLocaleLowerCase().indexOf(wanted.toLocaleLowerCase()) !== -1;

    let pattern;
    try {
        pattern = new RegExp(wanted, 'iu');
    } catch {
        // Half-typed or broken expressions from the settings never match.
        return false;
    }
    return pattern.test(text);
}

/**
 * A rule matches when it targets this app (or any app) and every text field
 * it fills in is found in the notification. Rules with no text are inert.
 */
export function ruleMatches(rule, item) {
    if (rule.app && rule.app !== item.app)
        return false;

    const checks = [[rule.title, item.title], [rule.body, item.body]]
        .map(([wanted, text]) => [(wanted ?? '').trim(), text])
        .filter(([wanted]) => wanted.length > 0);
    if (checks.length === 0)
        return false;

    const asRegex = rule.regex === 'true';
    return checks.every(([wanted, text]) => textHas(text, wanted, asRegex));
}

/**
 * Should `item` get a banner in `mode`?
 * Precedence: app override, then the first matching text rule, then the
 * mode's extra senders, then the app's group (or "urgent" for critical
 * notifications). None of it applies in All notifications or Do Not Disturb.
 *
 * @param {object} policy from readPolicy()
 * @param {string} mode
 * @param {{app: string, group: string, critical: boolean, shellAlert: boolean, title: string, body: string}} item
 * @returns {{allow: boolean, why: string}}
 */
export function judge(policy, mode, item) {
    if (mode === ALL)
        return {allow: true, why: 'all'};
    if (mode === DND)
        return {allow: false, why: 'do not disturb'};

    const override = (policy.overrides[mode] ?? {})[item.app];
    if (override === 'allow' || override === 'block')
        return {allow: override === 'allow', why: 'override'};

    const rule = (policy.rules[mode] ?? []).find(r => ruleMatches(r, item));
    if (rule)
        return {allow: rule.action !== 'block', why: 'text rule'};

    if (isExtra(mode, item))
        return {allow: true, why: 'extra'};

    const allowed = policy.groups[mode] ?? [];
    if (item.critical && allowed.includes(URGENT))
        return {allow: true, why: 'urgent'};
    return {allow: allowed.includes(item.group), why: 'group'};
}

/** One-line description of what a mode lets through, for the settings list. */
export function summarize(mode, groupsByMode) {
    if (mode === ALL)
        return 'Everything gets through, with no filtering';
    if (mode === DND)
        return 'Nothing gets through';

    const allowed = new Set(groupsByMode[mode] ?? []);
    const shown = GROUPS.filter(g => allowed.has(g.key)).map(g => g.label);
    const left = GROUPS.filter(g => !allowed.has(g.key)).map(g => g.label);

    if (left.length === 0)
        return 'Everything';
    if (allowed.has('other')) {
        const still = extras(mode).filter(e => !allowed.has(e.group)).map(e => e.label);
        return `Everything except ${left.join(', ')}${still.length ? `, but including ${still.join(', ')}` : ''}`;
    }
    if (allowed.has(URGENT))
        shown.unshift('Urgent');
    shown.push(...extras(mode).map(e => e.label));
    return shown.length ? shown.join(', ') : 'Only overrides and text rules';
}
