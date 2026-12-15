import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTotpSecret, totpCode, verifyTotp, base32Encode, base32Decode } from '../src/utils/totp.js';
import { encryptSecret, decryptSecret } from '../src/utils/secretBox.js';
import { escapeRegex, randomTicket } from '../src/utils/helpers.js';

test('TOTP secret round-trips and codes verify', () => {
  const secret = generateTotpSecret();
  assert.equal(base32Encode(base32Decode(secret)), secret);
  assert.equal(verifyTotp(secret, totpCode(secret)), true);
  assert.equal(verifyTotp(secret, '000000'), totpCode(secret) === '000000');
  assert.equal(verifyTotp(secret, 'abc'), false);
});

test('secretBox encrypts and decrypts, legacy plain passes through', () => {
  const enc = encryptSecret('smtp-app-password');
  assert.ok(enc.startsWith('enc:v1:'));
  assert.ok(!enc.includes('smtp-app-password'));
  assert.equal(decryptSecret(enc), 'smtp-app-password');
  assert.equal(decryptSecret('legacy-plain'), 'legacy-plain');
  assert.equal(encryptSecret(enc), enc);
});

test('helpers: regex escaping and ticket format', () => {
  assert.equal(escapeRegex('a.b*c'), 'a\\.b\\*c');
  assert.match(randomTicket(), /^SEM-\d{6}-PK$/);
});

import { ruleSlotTimes } from '../src/services/scheduleRuleService.js';

test('weekly schedule: Sat/Sun 11:00-20:00 and Fri 14:00-17:00 only', () => {
  const from = new Date('2026-12-15T00:00:00+05:00'); // Tuesday
  const weekend = ruleSlotTimes(
    { daysOfWeek: [6, 0], startTimeStr: '11:00', endTimeStr: '20:00', slotMinutes: 40, breakMinutes: 20, weeksAhead: 1 },
    from,
  );
  assert.equal(weekend.length, 18); // 9 slots x 2 days
  for (const s of weekend) {
    const pkt = new Date(s.startTime.getTime() + 5 * 3600000);
    assert.ok([0, 6].includes(pkt.getUTCDay()));
    assert.ok(pkt.getUTCHours() >= 11 && pkt.getUTCHours() <= 19);
  }
  const friday = ruleSlotTimes(
    { daysOfWeek: [5], startTimeStr: '14:00', endTimeStr: '17:00', slotMinutes: 40, breakMinutes: 20, weeksAhead: 1 },
    from,
  );
  assert.equal(friday.length, 3); // 14:00, 15:00, 16:00
});
