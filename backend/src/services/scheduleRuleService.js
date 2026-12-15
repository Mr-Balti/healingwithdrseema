import Availability from '../models/Availability.js';

// Pakistan time is a fixed UTC+05:00 offset (no daylight saving).
const PKT = '+05:00';
const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
};
const pad = (n) => String(n).padStart(2, '0');

/** All slot start/end instants a rule produces over the next `weeksAhead` weeks. */
export function ruleSlotTimes(rule, from = new Date()) {
  const weeks = Math.min(26, Math.max(1, rule.weeksAhead || 8));
  const startMin = toMinutes(rule.startTimeStr);
  const endMin = toMinutes(rule.endTimeStr);
  const step = (rule.slotMinutes || 40) + (rule.breakMinutes || 0);
  const out = [];
  if (endMin - startMin < (rule.slotMinutes || 40)) return out;

  // Walk day by day in Pakistan time, starting today.
  const todayPkt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(from);
  for (let d = 0; d < weeks * 7; d += 1) {
    const date = new Date(`${todayPkt}T12:00:00${PKT}`);
    date.setUTCDate(date.getUTCDate() + d);
    const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(date);
    const dow = new Date(`${ymd}T12:00:00${PKT}`).getUTCDay();
    // getUTCDay on the PKT-noon instant equals the PKT weekday.
    if (!rule.daysOfWeek.includes(dow)) continue;
    for (let t = startMin; t + (rule.slotMinutes || 40) <= endMin; t += step) {
      const start = new Date(`${ymd}T${pad(Math.floor(t / 60))}:${pad(t % 60)}:00${PKT}`);
      if (start <= from) continue;
      out.push({ startTime: start, endTime: new Date(start.getTime() + (rule.slotMinutes || 40) * 60000) });
    }
  }
  return out;
}

/**
 * Create the rule's future slots. Existing slots (same consultant + start
 * time) are left untouched, so re-generating never duplicates or unbooks.
 */
export async function generateRuleSlots(rule) {
  if (!rule.active) return { created: 0, skipped: 0 };
  const times = ruleSlotTimes(rule);
  if (!times.length) return { created: 0, skipped: 0 };
  const docs = times.map(({ startTime, endTime }) => ({
    therapistId: rule.therapistId,
    startTime,
    endTime,
    sessionType: rule.sessionType || 'both',
    availabilityStatus: 'available',
    sourceRuleId: rule._id,
  }));
  let created = 0;
  try {
    const inserted = await Availability.insertMany(docs, { ordered: false });
    created = inserted.length;
  } catch (err) {
    // Duplicate-key errors are expected for already-existing slots.
    created = err.insertedDocs?.length ?? err.result?.insertedCount ?? 0;
    if (!err.code && !err.writeErrors) throw err;
  }
  rule.lastGeneratedAt = new Date();
  await rule.save();
  return { created, skipped: docs.length - created, total: docs.length };
}

/** Remove/block the rule's future unbooked slots (booked ones are never touched). */
export async function clearRuleSlots(rule, { deleteSlots = false } = {}) {
  const filter = {
    sourceRuleId: rule._id,
    availabilityStatus: { $in: ['available', 'blocked'] },
    startTime: { $gt: new Date() },
  };
  if (deleteSlots) {
    const r = await Availability.deleteMany(filter);
    return r.deletedCount || 0;
  }
  const r = await Availability.updateMany(
    { ...filter, availabilityStatus: 'available' },
    { $set: { availabilityStatus: 'blocked' } },
  );
  return r.modifiedCount || 0;
}
