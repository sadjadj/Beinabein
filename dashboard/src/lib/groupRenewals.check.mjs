// Run: node src/lib/groupRenewals.check.mjs
import assert from 'node:assert/strict';
import { renewalDate, nextPeriodStart, openRenewals, closedRenewals } from './groupRenewals.js';

const club = { id: 'c', start_date: '2026-11-01' };
const reg = (o) => ({ group_id: 'c', person_phone: '0912', purchase_date: '2026-11-20', quantity: 1, ...o });

// 30 days, 60 for quantity 2; registering before the club starts counts from its start
assert.equal(renewalDate(reg({}), club), '2026-12-20');
assert.equal(renewalDate(reg({ quantity: 2 }), club), '2027-01-19');
assert.equal(renewalDate(reg({ purchase_date: '2026-10-20' }), club), '2026-12-01');
assert.equal(renewalDate(reg({ period_start: '2026-12-05' }), club), '2027-01-04');

// each session we cancel inside the period adds a week; outside it adds nothing
const us = (...dates) => ({ ...club, cancelled_sessions: dates.map(date => ({ date, by: 'us' })) });
assert.equal(renewalDate(reg({}), us('2026-11-24')), '2026-12-27');
assert.equal(renewalDate(reg({}), us('2026-11-24', '2026-12-01')), '2027-01-03');
assert.equal(renewalDate(reg({}), us('2026-11-10', '2026-12-22')), '2026-12-20');
// a week added earlier pulls a later cancelled date into the period
assert.equal(renewalDate(reg({}), us('2026-12-22', '2026-11-24')), '2027-01-03');
// cancelled by the members: burnt, no extra days
assert.equal(renewalDate(reg({}), { ...club, cancelled_sessions: [{ date: '2026-11-24', by: 'members' }] }), '2026-12-20');

// early renewal keeps the old end; late renewal starts on the registration day
assert.equal(nextPeriodStart('2026-12-20', '2026-12-15'), '2026-12-20');
assert.equal(nextPeriodStart('2026-12-20', '2026-12-28'), '2026-12-28');

// listed from 7 days before, stays when overdue, hidden 8 days before
assert.equal(openRenewals([club], [reg({})], '2026-12-13').length, 1);
assert.equal(openRenewals([club], [reg({})], '2027-01-10').length, 1);
assert.equal(openRenewals([club], [reg({})], '2026-12-12').length, 0);

// a closing status or a newer registration takes them off; ended clubs never show
assert.equal(openRenewals([club], [reg({ renewal_status: 'not_renewed' })], '2026-12-18').length, 0);
assert.equal(openRenewals([club], [reg({ renewal_status: 'follow_up' })], '2026-12-18').length, 1);
assert.equal(openRenewals([club], [reg({}), reg({ purchase_date: '2026-12-18', period_start: '2026-12-20' })], '2026-12-18').length, 0);
assert.equal(openRenewals([{ ...club, is_ended: true }], [reg({})], '2026-12-18').length, 0);
assert.equal(closedRenewals([club], [reg({ renewal_status: 'cancelled' }), reg({})]).length, 1);

console.log('groupRenewals ok');
