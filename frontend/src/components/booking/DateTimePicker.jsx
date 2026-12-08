import { useEffect, useMemo, useState } from 'react';
import { dayKey, formatDay, formatTime } from '../../utils/formatDate.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import EmptyState from '../common/EmptyState.jsx';
import { CalendarDays, Clock, CheckCircle2 } from 'lucide-react';

export default function DateTimePicker({ slots, sessionType, value, onChange }) {
  const { settings } = useSettings();
  const minAdvanceMins = settings.minAdvanceBookingMinutes ?? 30;

  const usable = useMemo(() => {
    const nowWithBuffer = new Date(Date.now() + minAdvanceMins * 60 * 1000);
    return slots.filter((s) => {
      const matchesType = s.sessionType === 'both' || s.sessionType === sessionType;
      const isFutureSlot = new Date(s.startTime) > nowWithBuffer;
      return matchesType && isFutureSlot;
    });
  }, [slots, sessionType, minAdvanceMins]);

  const days = useMemo(() => {
    const map = new Map();
    usable.forEach((s) => {
      const k = dayKey(s.startTime);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(s);
    });
    return [...map.entries()];
  }, [usable]);

  const [pickedDate, setPickedDate] = useState('');

  // Keep pickedDate aligned with currently selected slot or first open day
  useEffect(() => {
    if (!days.length) {
      setPickedDate('');
      return;
    }
    if (value) {
      const matched = usable.find((s) => s._id === value);
      if (matched) {
        setPickedDate(dayKey(matched.startTime));
        return;
      }
    }
    if (!pickedDate || !days.some(([k]) => k === pickedDate)) {
      setPickedDate(days[0][0]);
    }
  }, [days, value, usable, pickedDate]);

  if (!sessionType) {
    return (
      <div>
        <h3 style={{ margin: '0 0 0.4rem' }}>2. Choose Consultation Date &amp; Time</h3>
        <p className="hint">Please select a consultation mode above first to view open dates and times.</p>
      </div>
    );
  }

  if (!days.length) {
    return (
      <div>
        <h3 style={{ margin: '0 0 0.5rem' }}>2. Choose Consultation Date &amp; Time</h3>
        <EmptyState
          icon={CalendarDays}
          title="No open times right now"
          text={`There are currently no available slots for ${sessionType === 'online' ? 'Online Video' : 'In-Clinic'} consultations.`}
        />
      </div>
    );
  }

  const activeDay = days.some(([k]) => k === pickedDate) ? pickedDate : days[0][0];
  const times = days.find(([k]) => k === activeDay)?.[1] || [];
  const selectedSlot = times.find((s) => s._id === value) || null;

  const handleDateChange = (e) => {
    const nextDay = e.target.value;
    setPickedDate(nextDay);
    onChange(''); // reset time when user switches to a different date
  };

  const handleTimeChange = (e) => {
    onChange(e.target.value);
  };

  const slotDuration = (s) => {
    if (!s?.startTime || !s?.endTime) return settings.sessionDurationMinutes || 40;
    return Math.max(15, Math.round((new Date(s.endTime) - new Date(s.startTime)) / 60000));
  };

  return (
    <div>
      <h3 style={{ margin: '0 0 0.25rem' }}>2. Choose Consultation Date &amp; Time</h3>
      <p className="hint">
        All times are shown in Pakistan Standard Time (PKT).
        {minAdvanceMins > 0 ? ` Slots closing within ${minAdvanceMins} minutes are hidden.` : ''}
      </p>

      <div className="dt-picker-grid">
        {/* Separate Date Dropdown */}
        <div className="dt-field">
          <label className="dt-label" htmlFor="booking-date-select">
            <CalendarDays size={16} color="var(--teal-strong)" /> Select Date
          </label>
          <select
            id="booking-date-select"
            className="dt-select"
            value={activeDay}
            onChange={handleDateChange}
          >
            {days.map(([k, list]) => (
              <option key={k} value={k}>
                {formatDay(list[0].startTime)} ({list.length} {list.length === 1 ? 'slot' : 'slots'} open)
              </option>
            ))}
          </select>
        </div>

        {/* Separate Time Slot Dropdown */}
        <div className="dt-field">
          <label className="dt-label" htmlFor="booking-time-select">
            <Clock size={16} color="var(--teal-strong)" /> Select Time Slot
          </label>
          <select
            id="booking-time-select"
            className="dt-select"
            value={selectedSlot ? selectedSlot._id : ''}
            onChange={handleTimeChange}
            disabled={!times.length}
          >
            <option value="">-- Choose an open time --</option>
            {times.map((s) => (
              <option key={s._id} value={s._id}>
                {formatTime(s.startTime)} – {formatTime(s.endTime)} PKT ({slotDuration(s)} min)
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedSlot && (
        <div className="dt-summary-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
            <CheckCircle2 size={18} color="var(--ok)" />
            <span>
              Selected: {formatDay(selectedSlot.startTime)} &middot; {formatTime(selectedSlot.startTime)} – {formatTime(selectedSlot.endTime)} PKT
            </span>
          </div>
          <span className="badge badge-ok">{slotDuration(selectedSlot)} Minutes</span>
        </div>
      )}
    </div>
  );
}
