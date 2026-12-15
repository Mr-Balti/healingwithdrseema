import { useMemo, useState } from 'react';
import { adminService } from '../services/adminService.js';
import useAsync from '../hooks/useAsync.js';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { formatDateTime, formatDay, formatTime, dayKey } from '../utils/formatDate.js';
import { CalendarClock, Plus, Lock, Unlock, Trash2, CalendarX2 } from 'lucide-react';

const DAYS = [
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
  { id: 0, label: 'Sun' },
];

function todayYmd() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
}

function addDaysYmd(ymd, days) {
  const d = new Date(`${ymd}T12:00:00+05:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(d);
}


const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const fmt12 = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${suffix}`;
};

/** Recurring weekly clinic hours. Only slots from active rules are bookable. */
function WeeklyRules({ therapistId, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const rulesRes = useAsync(
    () => (therapistId ? adminService.scheduleRules(therapistId) : Promise.resolve({ rules: [] })),
    [therapistId],
  );
  const [form, setForm] = useState({
    label: 'Weekend clinic', daysOfWeek: [6, 0], startTimeStr: '11:00', endTimeStr: '20:00',
    slotMinutes: 40, breakMinutes: 20, sessionType: 'both', weeksAhead: 8,
  });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (d) => set('daysOfWeek', form.daysOfWeek.includes(d)
    ? form.daysOfWeek.filter((x) => x !== d) : [...form.daysOfWeek, d]);

  const refresh = () => { rulesRes.reload(); onChanged?.(); };
  const create = async (e) => {
    e.preventDefault();
    if (!form.daysOfWeek.length) return toast.error('Select at least one day.');
    setBusy(true);
    try {
      const r = await adminService.createScheduleRule({ ...form, therapistId, active: true });
      toast.success(r.message);
      refresh();
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const act = async (fn, okText) => {
    try { const r = await fn(); toast.success(r?.message || okText); refresh(); }
    catch (err) { toast.error(err.message); }
  };

  return (
    <section className="form-card" style={{ marginBottom: '2rem' }} aria-label="Weekly clinic schedule">
      <h2 style={{ marginTop: 0, fontSize: '1.25rem' }}>🗓️ Weekly Clinic Schedule (recurring)</h2>
      <p style={{ color: 'var(--muted)', marginTop: 0 }}>
        Set the days and hours the clinic works — for example <strong>Saturday + Sunday 11:00 AM – 8:00 PM</strong> and
        <strong> Friday 2:00 – 5:00 PM</strong>. Slots open automatically for the coming weeks, and patients can
        <strong> only</strong> book inside this schedule. Pause a rule to close its future slots instantly.
      </p>

      {rulesRes.loading ? <Loader /> : rulesRes.error ? <ErrorMessage>{rulesRes.error}</ErrorMessage>
        : !rulesRes.data.rules.length ? <p>No weekly schedule yet — add your first rule below.</p> : (
          <div className="list" style={{ marginBottom: '1.25rem' }}>
            {rulesRes.data.rules.map((r) => (
              <div className="item" key={r._id} style={{ alignItems: 'flex-start', display: 'block' }}>
                <h3>
                  {r.label}{' '}
                  <span className={`badge ${r.active ? 'badge-ok' : 'badge-warn'}`}>{r.active ? 'OPEN' : 'PAUSED'}</span>
                </h3>
                <p>
                  <strong>{r.daysOfWeek.map((d) => DAY_NAMES[d]).join(', ')}</strong>
                  {' · '}{fmt12(r.startTimeStr)} – {fmt12(r.endTimeStr)} PKT
                  {' · '}{r.slotMinutes} min session + {r.breakMinutes} min break
                  {' · '}{r.sessionType === 'both' ? 'Online + In-Clinic' : r.sessionType}
                  {' · '}{r.slotCounts?.available || 0} open slot(s) ahead
                </p>
                <div className="btn-row">
                  <Button size="sm" variant="secondary" onClick={() => act(() => adminService.updateScheduleRule(r._id, { active: !r.active }))}>
                    {r.active ? 'Pause (close future slots)' : 'Resume (open slots)'}
                  </Button>
                  {r.active && (
                    <Button size="sm" variant="secondary" onClick={() => act(() => adminService.generateScheduleRule(r._id))}>
                      Open more weeks
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={async () => {
                    const ok = await confirm({
                      title: 'Delete Schedule Rule?',
                      message: `Delete "${r.label}" and its unbooked future slots? Existing bookings stay.`,
                      confirmText: 'Delete', tone: 'danger',
                    });
                    if (ok) act(() => adminService.deleteScheduleRule(r._id));
                  }}>Delete</Button>
                </div>
              </div>
            ))}
          </div>
        )}

      <form onSubmit={create}>
        <h3 style={{ marginBottom: '.5rem' }}>Add a schedule rule</h3>
        <div className="grid-2">
          <Input label="Rule name" value={form.label} onChange={(e) => set('label', e.target.value)} required
            placeholder="e.g. Weekend clinic / Friday clinic" />
          <Input label="Session type" as="select" value={form.sessionType} onChange={(e) => set('sessionType', e.target.value)}>
            <option value="both">Online + In-Clinic</option>
            <option value="online">Online only</option>
            <option value="clinic">In-Clinic only</option>
          </Input>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
          <legend style={{ fontWeight: 600, marginBottom: '.4rem' }}>Clinic days</legend>
          <div className="btn-row">
            {DAYS.map(({ id, label }) => (
              <button key={id} type="button" className="chip" aria-pressed={form.daysOfWeek.includes(id)}
                onClick={() => toggle(id)}>{label}</button>
            ))}
          </div>
        </fieldset>
        <div className="grid-2">
          <Input label="Start time (PKT)" type="time" value={form.startTimeStr} onChange={(e) => set('startTimeStr', e.target.value)} required />
          <Input label="End time (PKT)" type="time" value={form.endTimeStr} onChange={(e) => set('endTimeStr', e.target.value)} required />
          <Input label="Session minutes" type="number" min={15} max={240} value={form.slotMinutes}
            onChange={(e) => set('slotMinutes', Number(e.target.value))} required />
          <Input label="Break minutes" type="number" min={0} max={240} value={form.breakMinutes}
            onChange={(e) => set('breakMinutes', Number(e.target.value))} required />
          <Input label="Open slots for next (weeks)" type="number" min={1} max={26} value={form.weeksAhead}
            onChange={(e) => set('weeksAhead', Number(e.target.value))} required />
        </div>
        <Button type="submit" size="sm" loading={busy}>Save Schedule &amp; Open Slots</Button>
      </form>
    </section>
  );
}

export default function AdminSchedule() {
  const toast = useToast();
  const confirm = useConfirm();
  const { settings } = useSettings();

  const therapistsRes = useAsync(() => adminService.therapists({ status: 'approved' }), []);
  const [selectedTherapist, setSelectedTherapist] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const activeTherapistId = selectedTherapist || therapistsRes.data?.items?.[0]?._id || '';

  const slotsRes = useAsync(
    () => (activeTherapistId ? adminService.availability({ therapistId: activeTherapistId, date: filterDate, status: filterStatus }) : Promise.resolve({ slots: [] })),
    [activeTherapistId, filterDate, filterStatus]
  );

  // Generator state
  const [mode, setMode] = useState('range'); // 'range' | 'dates'
  const [startDate, setStartDate] = useState(() => addDaysYmd(todayYmd(), 1));
  const [endDate, setEndDate] = useState(() => addDaysYmd(todayYmd(), 14));
  const [daysOfWeek, setDaysOfWeek] = useState([1, 2, 3, 4, 5, 6]); // Mon-Sat default
  const [specificDateInput, setSpecificDateInput] = useState(() => addDaysYmd(todayYmd(), 1));
  const [specificDates, setSpecificDates] = useState([]);

  const [scheduleType, setScheduleType] = useState('interval'); // 'interval' | 'custom'
  const [startTimeStr, setStartTimeStr] = useState('10:00');
  const [endTimeStr, setEndTimeStr] = useState('20:00');
  const [slotMinutes, setSlotMinutes] = useState(String(settings.sessionDurationMinutes || 40));
  const [breakMinutes, setBreakMinutes] = useState('20');
  const [customTimeInput, setCustomTimeInput] = useState('10:00');
  const [customTimes, setCustomTimes] = useState(['10:00', '11:00', '14:00', '16:00', '18:00', '20:00']);
  const [sessionType, setSessionType] = useState('both');
  const [initialStatus, setInitialStatus] = useState('available');
  const [busy, setBusy] = useState(false);

  // Quick date blocker
  const [blockDate, setBlockDate] = useState(() => addDaysYmd(todayYmd(), 1));

  // Selected slots for bulk action
  const [selectedIds, setSelectedIds] = useState([]);

  const toggleDay = (id) => {
    setDaysOfWeek((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const addSpecificDate = () => {
    if (!specificDateInput) return;
    if (!specificDates.includes(specificDateInput)) {
      setSpecificDates((prev) => [...prev, specificDateInput].sort());
    }
  };

  const addCustomTime = () => {
    if (!customTimeInput) return;
    if (!customTimes.includes(customTimeInput)) {
      setCustomTimes((prev) => [...prev, customTimeInput].sort());
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!activeTherapistId) return toast.error('No approved consultant found.');
    if (mode === 'range' && !daysOfWeek.length) return toast.error('Select at least one day of the week.');
    if (mode === 'dates' && !specificDates.length) return toast.error('Add at least one specific date.');
    if (scheduleType === 'custom' && !customTimes.length) return toast.error('Add at least one time.');

    setBusy(true);
    try {
      const res = await adminService.generateAvailability({
        therapistId: activeTherapistId,
        mode,
        startDate,
        endDate,
        daysOfWeek,
        specificDates,
        scheduleType,
        startTimeStr,
        endTimeStr,
        slotMinutes: Number(slotMinutes),
        breakMinutes: Number(breakMinutes),
        customTimes,
        sessionType,
        availabilityStatus: initialStatus,
      });
      toast.success(res.message || 'Slots generated successfully!');
      setSelectedIds([]);
      slotsRes.reload();
    } catch (err) {
      toast.error(err.message || 'Failed to generate slots.');
    } finally {
      setBusy(false);
    }
  };

  const runDateAction = async (action) => {
    if (!blockDate) return toast.error('Please pick a date.');
    const labelMap = {
      block: `Block all open slots on ${blockDate}? Patients will not be able to book this date.`,
      unblock: `Re-open all blocked slots on ${blockDate}?`,
      delete: `Delete all unbooked slots on ${blockDate}?`,
    };
    const ok = await confirm({
      title: action === 'delete' ? 'Delete Date Slots?' : action === 'block' ? 'Close / Block Date?' : 'Re-open Date?',
      message: labelMap[action],
      confirmText: 'Proceed',
      tone: action === 'delete' ? 'danger' : action === 'block' ? 'warn' : 'primary',
    });
    if (!ok) return;

    try {
      const res = await adminService.bulkAvailability({ therapistId: activeTherapistId, date: blockDate, action });
      toast.success(res.message);
      setSelectedIds([]);
      slotsRes.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const runBulkAction = async (action, extra = {}) => {
    if (!selectedIds.length) return toast.warn('Select at least one slot first.');
    if (action === 'delete') {
      const ok = await confirm({
        title: 'Delete Selected Slots?',
        message: `Delete ${selectedIds.length} selected unbooked slot(s)?`,
        confirmText: 'Delete',
        tone: 'danger',
      });
      if (!ok) return;
    }
    try {
      const res = await adminService.bulkAvailability({ therapistId: activeTherapistId, slotIds: selectedIds, action, ...extra });
      toast.success(res.message);
      setSelectedIds([]);
      slotsRes.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleSlotStatus = async (s) => {
    const next = s.availabilityStatus === 'available' ? 'blocked' : 'available';
    try {
      await adminService.updateSlot(s._id, { availabilityStatus: next });
      toast.success(next === 'blocked' ? 'Slot blocked.' : 'Slot opened for booking.');
      slotsRes.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const changeSlotMode = async (s, nextMode) => {
    try {
      await adminService.updateSlot(s._id, { sessionType: nextMode });
      toast.success('Slot mode updated.');
      slotsRes.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deleteOne = async (s) => {
    const ok = await confirm({
      title: 'Delete Slot?',
      message: `Remove the ${formatDateTime(s.startTime)} slot?`,
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await adminService.deleteSlot(s._id);
      toast.success('Slot deleted.');
      slotsRes.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const slots = slotsRes.data?.slots || [];
  const editableSlotIds = useMemo(
    () => slots.filter((s) => ['available', 'blocked'].includes(s.availabilityStatus)).map((s) => s._id),
    [slots]
  );

  const groupedSummary = useMemo(() => {
    const counts = { available: 0, booked: 0, reserved: 0, blocked: 0 };
    slots.forEach((s) => { counts[s.availabilityStatus] = (counts[s.availabilityStatus] || 0) + 1; });
    return counts;
  }, [slots]);

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Schedule &amp; Slot Authority</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>
            Control exact days, dates, start times, session durations, and block holidays without touching code.
          </p>
        </div>

        {therapistsRes.data?.items?.length > 1 && (
          <div style={{ minWidth: 240 }}>
            <Input
              label="Consultant"
              as="select"
              value={activeTherapistId}
              onChange={(e) => { setSelectedTherapist(e.target.value); setSelectedIds([]); }}
            >
              {therapistsRes.data.items.map((t) => (
                <option key={t._id} value={t._id}>{t.professionalName}</option>
              ))}
            </Input>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="stat-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="stat"><strong>{groupedSummary.available}</strong><span>Open Slots</span></div>
        <div className="stat"><strong>{groupedSummary.booked}</strong><span>Booked</span></div>
        <div className="stat"><strong>{groupedSummary.reserved}</strong><span>Held (10-min)</span></div>
        <div className="stat"><strong>{groupedSummary.blocked}</strong><span>Blocked / Closed</span></div>
      </div>

      {activeTherapistId && <WeeklyRules therapistId={activeTherapistId} onChanged={() => slotsRes.reload()} />}

      <div className="profile-grid" style={{ alignItems: 'start', marginBottom: '2rem' }}>
        {/* Generator Card */}
        <form className="form-card" onSubmit={handleGenerate}>
          <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.25rem' }}>
            <CalendarClock size={20} color="var(--teal-strong)" /> Open / Generate Appointment Slots
          </h2>

          <div className="tabs" style={{ marginBottom: '1rem' }}>
            <button type="button" className="chip" aria-pressed={mode === 'range'} onClick={() => setMode('range')}>
              Weekly Days &amp; Date Range
            </button>
            <button type="button" className="chip" aria-pressed={mode === 'dates'} onClick={() => setMode('dates')}>
              Specific Dates Only
            </button>
          </div>

          {mode === 'range' ? (
            <>
              <div className="grid-2">
                <Input label="From Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
                <Input label="To Date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
              </div>
              <div className="field">
                <label>Open Days of the Week</label>
                <div className="day-toggle-grid">
                  {DAYS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className="day-pill"
                      aria-pressed={daysOfWeek.includes(d.id)}
                      onClick={() => toggleDay(d.id)}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="field">
              <label>Pick Specific Dates</label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  type="date"
                  value={specificDateInput}
                  onChange={(e) => setSpecificDateInput(e.target.value)}
                  style={{ flex: 1 }}
                />
                <Button type="button" size="sm" variant="secondary" onClick={addSpecificDate}>
                  <Plus size={15} /> Add Date
                </Button>
              </div>
              {specificDates.length > 0 && (
                <div className="tags" style={{ marginTop: '0.6rem' }}>
                  {specificDates.map((d) => (
                    <span key={d} className="badge" style={{ gap: '0.4rem' }}>
                      {d}
                      <button
                        type="button"
                        onClick={() => setSpecificDates((prev) => prev.filter((x) => x !== d))}
                        style={{ background: 'none', border: 0, cursor: 'pointer', fontWeight: 700, color: 'inherit', padding: 0 }}
                        aria-label={`Remove ${d}`}
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="tabs" style={{ marginTop: '0.5rem', marginBottom: '1rem' }}>
            <button type="button" className="chip" aria-pressed={scheduleType === 'interval'} onClick={() => setScheduleType('interval')}>
              Auto-Split Time Window
            </button>
            <button type="button" className="chip" aria-pressed={scheduleType === 'custom'} onClick={() => setScheduleType('custom')}>
              Exact Custom Times
            </button>
          </div>

          {scheduleType === 'interval' ? (
            <div className="grid-2">
              <Input label="Day Starts (PKT)" type="time" value={startTimeStr} onChange={(e) => setStartTimeStr(e.target.value)} required />
              <Input label="Day Ends (PKT)" type="time" value={endTimeStr} onChange={(e) => setEndTimeStr(e.target.value)} required />
              <Input label="Session Duration (Minutes)" type="number" min={15} max={240} value={slotMinutes} onChange={(e) => setSlotMinutes(e.target.value)} required />
              <Input label="Break Between Slots (Minutes)" type="number" min={0} max={120} value={breakMinutes} onChange={(e) => setBreakMinutes(e.target.value)} required />
            </div>
          ) : (
            <>
              <div className="grid-2">
                <Input label="Session Duration (Minutes)" type="number" min={15} max={240} value={slotMinutes} onChange={(e) => setSlotMinutes(e.target.value)} required />
                <div className="field">
                  <label>Add Start Time (PKT)</label>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <input type="time" value={customTimeInput} onChange={(e) => setCustomTimeInput(e.target.value)} style={{ flex: 1 }} />
                    <Button type="button" size="sm" variant="secondary" onClick={addCustomTime}><Plus size={15} /> Add</Button>
                  </div>
                </div>
              </div>
              <div className="tags" style={{ marginBottom: '1rem' }}>
                {customTimes.map((t) => (
                  <span key={t} className="badge" style={{ gap: '0.4rem' }}>
                    {t}
                    <button
                      type="button"
                      onClick={() => setCustomTimes((prev) => prev.filter((x) => x !== t))}
                      style={{ background: 'none', border: 0, cursor: 'pointer', fontWeight: 700, color: 'inherit', padding: 0 }}
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            </>
          )}

          <div className="grid-2">
            <Input label="Allowed Mode" as="select" value={sessionType} onChange={(e) => setSessionType(e.target.value)}>
              <option value="both">Both Online &amp; In-Clinic</option>
              <option value="online">Online Video Only</option>
              <option value="clinic">In-Clinic Visit Only</option>
            </Input>
            <Input label="Initial Status" as="select" value={initialStatus} onChange={(e) => setInitialStatus(e.target.value)}>
              <option value="available">Open (Bookable immediately)</option>
              <option value="blocked">Blocked (Hold for later)</option>
            </Input>
          </div>

          <Button type="submit" loading={busy} style={{ width: '100%' }}>
            <Plus size={16} /> Generate &amp; Save Slots
          </Button>
        </form>

        {/* Quick Date Blocker / Holiday Manager */}
        <div className="form-card">
          <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.25rem' }}>
            <CalendarX2 size={20} color="var(--teal-strong)" /> Quick Date Control (Holidays / Off Days)
          </h2>
          <p className="hint" style={{ marginBottom: '1rem' }}>
            Need to close a specific date for a holiday or emergency? Block, re-open, or clear all unbooked slots on that date in one click.
          </p>

          <Input label="Choose Date" type="date" value={blockDate} onChange={(e) => setBlockDate(e.target.value)} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <Button type="button" variant="secondary" onClick={() => runDateAction('block')}>
              <Lock size={15} /> Block / Close Entire Date
            </Button>
            <Button type="button" variant="ghost" onClick={() => runDateAction('unblock')}>
              <Unlock size={15} /> Re-open Blocked Slots on Date
            </Button>
            <Button type="button" variant="danger" onClick={() => runDateAction('delete')}>
              <Trash2 size={15} /> Delete Unbooked Slots on Date
            </Button>
          </div>
        </div>
      </div>

      {/* Filter & Bulk Action Bar */}
      <h2>All Scheduled Slots</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-end', marginBottom: '1rem' }}>
        <div style={{ minWidth: 190 }}>
          <Input label="Filter by Date" type="date" value={filterDate} onChange={(e) => { setFilterDate(e.target.value); setSelectedIds([]); }} />
        </div>
        <div style={{ minWidth: 180 }}>
          <Input label="Filter by Status" as="select" value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); setSelectedIds([]); }}>
            <option value="">All statuses</option>
            <option value="available">Open (available)</option>
            <option value="booked">Booked</option>
            <option value="reserved">Held (reserved)</option>
            <option value="blocked">Blocked</option>
          </Input>
        </div>
        {(filterDate || filterStatus) && (
          <div style={{ marginBottom: '1rem' }}>
            <Button size="sm" variant="ghost" onClick={() => { setFilterDate(''); setFilterStatus(''); }}>
              Clear Filters
            </Button>
          </div>
        )}
      </div>

      {selectedIds.length > 0 && (
        <div style={{ background: 'var(--aqua)', border: '1px solid var(--teal)', borderRadius: 'var(--r-sm)', padding: '0.75rem 1rem', marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <strong>{selectedIds.length} slot(s) selected</strong>
          <div className="btn-row">
            <Button size="sm" variant="secondary" onClick={() => runBulkAction('block')}>Block Selected</Button>
            <Button size="sm" variant="secondary" onClick={() => runBulkAction('unblock')}>Open Selected</Button>
            <Button size="sm" variant="ghost" onClick={() => runBulkAction('set_mode', { sessionType: 'online' })}>Set Online Only</Button>
            <Button size="sm" variant="ghost" onClick={() => runBulkAction('set_mode', { sessionType: 'clinic' })}>Set Clinic Only</Button>
            <Button size="sm" variant="ghost" onClick={() => runBulkAction('set_mode', { sessionType: 'both' })}>Set Both Modes</Button>
            <Button size="sm" variant="danger" onClick={() => runBulkAction('delete')}>Delete Selected</Button>
          </div>
        </div>
      )}

      {slotsRes.loading ? <Loader /> : slotsRes.error ? <ErrorMessage>{slotsRes.error}</ErrorMessage> : !slots.length ? (
        <EmptyState icon={CalendarClock} title="No matching slots" text="Use the generator above to open appointment slots for patients." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <input
                    type="checkbox"
                    checked={editableSlotIds.length > 0 && editableSlotIds.every((id) => selectedIds.includes(id))}
                    onChange={(e) => setSelectedIds(e.target.checked ? editableSlotIds : [])}
                    aria-label="Select all editable slots"
                  />
                </th>
                <th>Date</th>
                <th>Time (PKT)</th>
                <th>Duration</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((s) => {
                const editable = ['available', 'blocked'].includes(s.availabilityStatus);
                const mins = Math.max(15, Math.round((new Date(s.endTime) - new Date(s.startTime)) / 60000));
                return (
                  <tr key={s._id}>
                    <td>
                      {editable && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s._id)}
                          onChange={(e) => setSelectedIds((prev) => e.target.checked ? [...prev, s._id] : prev.filter((x) => x !== s._id))}
                          aria-label={`Select slot ${dayKey(s.startTime)}`}
                        />
                      )}
                    </td>
                    <td>{formatDay(s.startTime)}</td>
                    <td style={{ fontWeight: 600 }}>{formatTime(s.startTime)} – {formatTime(s.endTime)}</td>
                    <td>{mins} min</td>
                    <td>
                      {editable ? (
                        <select
                          value={s.sessionType}
                          onChange={(e) => changeSlotMode(s, e.target.value)}
                          style={{ padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid var(--line)' }}
                        >
                          <option value="both">Both</option>
                          <option value="online">Online</option>
                          <option value="clinic">Clinic</option>
                        </select>
                      ) : (
                        <span style={{ textTransform: 'capitalize' }}>{s.sessionType}</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${s.availabilityStatus === 'available' ? 'badge-ok' : s.availabilityStatus === 'booked' ? 'badge-demo' : s.availabilityStatus === 'reserved' ? 'badge-warn' : 'badge-danger'}`}>
                        {s.availabilityStatus}
                      </span>
                    </td>
                    <td>
                      {editable ? (
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <Button size="sm" variant="secondary" onClick={() => toggleSlotStatus(s)}>
                            {s.availabilityStatus === 'available' ? <><Lock size={14} /> Block</> : <><Unlock size={14} /> Open</>}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => deleteOne(s)} aria-label="Delete slot">
                            <Trash2 size={15} color="var(--danger)" />
                          </Button>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Locked by booking</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
