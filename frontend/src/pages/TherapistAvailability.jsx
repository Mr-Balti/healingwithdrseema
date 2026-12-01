import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { therapistService } from '../services/therapistService.js';
import useAsync from '../hooks/useAsync.js';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { formatDateTime } from '../utils/formatDate.js';

export default function TherapistAvailability() {
  const { data, loading, error, reload } = useAsync(() => therapistService.myAvailability(), []);
  const [f, setF] = useState({ start: '', end: '', sessionType: 'both', slotMinutes: '40' });
  const [state, setState] = useState({ loading: false, error: '', ok: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    setState({ loading: true, error: '', ok: '' });
    try {
      // datetime-local gives the browser's local time; send it as an exact UTC instant.
      await therapistService.addAvailability({
        startTime: new Date(f.start).toISOString(), endTime: new Date(f.end).toISOString(),
        sessionType: f.sessionType, slotMinutes: Number(f.slotMinutes),
      });
      setState({ loading: false, error: '', ok: 'Slots added.' });
      reload();
    } catch (err) { setState({ loading: false, error: err.message, ok: '' }); }
  };

  const remove = async (id) => {
    try { await therapistService.deleteAvailability(id); reload(); }
    catch (err) { setState({ loading: false, error: err.message, ok: '' }); }
  };

  return (
    <>
      <h1>Availability</h1>
      <p>One shared calendar covers both online and clinic sessions. Set your fees in your profile first.</p>
      <form className="form-card" style={{ maxWidth: 560, marginBottom: '2rem' }} onSubmit={add}>
        <ErrorMessage>{state.error}</ErrorMessage><ErrorMessage tone="ok">{state.ok}</ErrorMessage>
        <div className="grid-2">
          <Input label="From" type="datetime-local" value={f.start} onChange={set('start')} required />
          <Input label="To" type="datetime-local" value={f.end} onChange={set('end')} required />
          <Input label="Session type" as="select" value={f.sessionType} onChange={set('sessionType')}>
            <option value="both">Online or clinic</option><option value="online">Online only</option><option value="clinic">Clinic only</option>
          </Input>
          <Input label="Split into slots of" as="select" value={f.slotMinutes} onChange={set('slotMinutes')}>
            <option value="30">30 minutes</option><option value="40">40 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option>
          </Input>
        </div>
        <Button type="submit" loading={state.loading}>Add slots</Button>
      </form>
      <h2>Your upcoming slots</h2>
      {loading ? <Loader /> : error ? <ErrorMessage>{error}</ErrorMessage> : !data.slots.length ? <EmptyState title="No slots yet" text="Add the times you are available to see bookings." /> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Time</th><th>Type</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{data.slots.map((s) => (
            <tr key={s._id}><td>{formatDateTime(s.startTime)}</td><td>{s.sessionType}</td><td>{s.availabilityStatus}</td>
              <td>{['available', 'blocked'].includes(s.availabilityStatus) && <Button size="sm" variant="ghost" onClick={() => remove(s._id)} aria-label={`Delete slot ${formatDateTime(s.startTime)}`}><Trash2 size={16} aria-hidden="true" /></Button>}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
