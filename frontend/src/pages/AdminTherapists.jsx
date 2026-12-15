import { useState } from 'react';
import { adminService } from '../services/adminService.js';
import useAsync from '../hooks/useAsync.js';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { formatCurrency } from '../utils/formatCurrency.js';
import { Edit3, Plus, X, Stethoscope } from 'lucide-react';

export default function AdminTherapists() {
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState('approved');
  const { data, loading, error, reload } = useAsync(() => adminService.therapists({ status }), [status]);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);

  const [newForm, setNewForm] = useState({
    name: '', email: '', phone: '', password: '',
    professionalName: '', experienceYears: '5',
    onlineFee: '10000', clinicFee: '10000', clinicAddress: '',
    specializations: 'Clinical Psychology, CBT', languages: 'English, Urdu', bio: '',
  });

  const decide = async (t, next) => {
    const ok = await confirm({
      title: `Set Status to "${next}"?`,
      message: `Change ${t.professionalName}'s verification status to "${next}"?`,
      confirmText: `Set ${next}`,
      tone: next === 'approved' ? 'primary' : 'danger',
    });
    if (!ok) return;
    try {
      await adminService.verify(t._id, next);
      toast.success(`${t.professionalName} is now ${next}.`);
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openEdit = (t) => {
    setEditing({
      _id: t._id,
      professionalName: t.professionalName || '',
      experienceYears: String(t.experienceYears ?? 0),
      onlineFee: String(t.onlineFee ?? 0),
      clinicFee: String(t.clinicFee ?? 0),
      clinicAddress: t.clinicAddress || '',
      bio: t.bio || '',
      specializations: (t.specializations || []).join(', '),
      languages: (t.languages || []).join(', '),
      verificationStatus: t.verificationStatus || 'approved',
    });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminService.updateTherapist(editing._id, {
        professionalName: editing.professionalName.trim(),
        experienceYears: Number(editing.experienceYears),
        onlineFee: Number(editing.onlineFee),
        clinicFee: Number(editing.clinicFee),
        clinicAddress: editing.clinicAddress.trim(),
        bio: editing.bio.trim(),
        specializations: editing.specializations.split(',').map((s) => s.trim()).filter(Boolean),
        languages: editing.languages.split(',').map((s) => s.trim()).filter(Boolean),
        verificationStatus: editing.verificationStatus,
      });
      toast.success('Consultant profile & fees updated!');
      setEditing(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminService.createTherapist({
        name: newForm.name.trim(),
        email: newForm.email.trim(),
        phone: newForm.phone.trim(),
        password: newForm.password,
        professionalName: newForm.professionalName.trim(),
        experienceYears: Number(newForm.experienceYears) || 0,
        onlineFee: Number(newForm.onlineFee) || 0,
        clinicFee: Number(newForm.clinicFee) || 0,
        clinicAddress: newForm.clinicAddress.trim(),
        bio: newForm.bio.trim(),
        specializations: newForm.specializations.split(',').map((s) => s.trim()).filter(Boolean),
        languages: newForm.languages.split(',').map((s) => s.trim()).filter(Boolean),
      });
      toast.success('New consultant added and approved!');
      setCreating(false);
      setStatus('approved');
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Consultants &amp; Therapists</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>Edit consultant fees, clinic address, bio, specializations, or approve profiles.</p>
        </div>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus size={16} /> Add Consultant
        </Button>
      </div>

      <div style={{ maxWidth: 240, marginBottom: '1rem' }}>
        <Input label="Show Status" as="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          {['approved', 'pending', 'rejected', 'suspended'].map((s) => <option key={s} value={s}>{s}</option>)}
        </Input>
      </div>

      {loading ? <Loader /> : error ? <ErrorMessage>{error}</ErrorMessage> : !data.items.length ? <EmptyState title={`No ${status} consultants`} /> : (
        <div className="list">
          {data.items.map((t) => (
            <div className="item" key={t._id} style={{ alignItems: 'flex-start' }}>
              <div>
                <h3>{t.professionalName} {t.isDemo && <span className="badge badge-demo">Demo</span>}</h3>
                <p>{t.userId?.email}</p>
                <p>
                  Online: <strong>{formatCurrency(t.onlineFee)}</strong> &middot; Clinic: <strong>{formatCurrency(t.clinicFee)}</strong> &middot; {t.experienceYears} yrs exp
                </p>
                <p>{t.specializations?.join(', ') || 'No specializations'}</p>
                {t.clinicAddress && <p><small>{t.clinicAddress}</small></p>}
              </div>
              <div className="btn-row">
                <Button size="sm" variant="secondary" onClick={() => openEdit(t)}>
                  <Edit3 size={14} /> Edit Profile &amp; Fees
                </Button>
                {t.verificationStatus !== 'approved' && <Button size="sm" onClick={() => decide(t, 'approved')}>Approve</Button>}
                {t.verificationStatus !== 'rejected' && <Button size="sm" variant="secondary" onClick={() => decide(t, 'rejected')}>Reject</Button>}
                {t.verificationStatus === 'approved' && <Button size="sm" variant="ghost" onClick={() => decide(t, 'suspended')}>Suspend</Button>}
                <Button size="sm" variant="ghost" onClick={async () => {
                  const ok = await confirm({ title: 'Delete Consultant?', message: `Permanently delete ${t.professionalName}'s profile and unbooked slots?`, confirmText: 'Delete', tone: 'danger' });
                  if (!ok) return;
                  try { await adminService.deleteTherapist(t._id); toast.success('Consultant deleted.'); reload(); }
                  catch (err) { toast.error(err.message); }
                }}>Delete</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Therapist Modal */}
      {editing && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
          <form className="form-card modal-card" style={{ maxWidth: 560 }} onSubmit={saveEdit}>
            <button type="button" className="modal-close" onClick={() => setEditing(null)} aria-label="Close"><X size={20} /></button>
            <div className="modal-title">
              <div className="modal-icon"><Edit3 size={20} /></div>
              <h3>Edit Consultant Details</h3>
            </div>
            <div className="grid-2">
              <Input label="Professional Name" value={editing.professionalName} onChange={(e) => setEditing({ ...editing, professionalName: e.target.value })} required />
              <Input label="Experience (Years)" type="number" min={0} max={70} value={editing.experienceYears} onChange={(e) => setEditing({ ...editing, experienceYears: e.target.value })} />
              <Input label="Online Consultation Fee" type="number" min={0} value={editing.onlineFee} onChange={(e) => setEditing({ ...editing, onlineFee: e.target.value })} required />
              <Input label="In-Clinic Consultation Fee" type="number" min={0} value={editing.clinicFee} onChange={(e) => setEditing({ ...editing, clinicFee: e.target.value })} required />
            </div>
            <Input label="Clinic Address" value={editing.clinicAddress} onChange={(e) => setEditing({ ...editing, clinicAddress: e.target.value })} />
            <div className="grid-2">
              <Input label="Specializations (comma-separated)" value={editing.specializations} onChange={(e) => setEditing({ ...editing, specializations: e.target.value })} />
              <Input label="Languages (comma-separated)" value={editing.languages} onChange={(e) => setEditing({ ...editing, languages: e.target.value })} />
            </div>
            <Input label="Bio / About" as="textarea" value={editing.bio} onChange={(e) => setEditing({ ...editing, bio: e.target.value })} />
            <Input label="Status" as="select" value={editing.verificationStatus} onChange={(e) => setEditing({ ...editing, verificationStatus: e.target.value })}>
              {['approved', 'pending', 'rejected', 'suspended'].map((s) => <option key={s} value={s}>{s}</option>)}
            </Input>
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" size="sm" loading={busy}>Save Changes</Button>
            </div>
          </form>
        </div>
      )}

      {/* Create Therapist Modal */}
      {creating && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setCreating(false); }}>
          <form className="form-card modal-card" style={{ maxWidth: 560 }} onSubmit={saveCreate}>
            <button type="button" className="modal-close" onClick={() => setCreating(false)} aria-label="Close"><X size={20} /></button>
            <div className="modal-title">
              <div className="modal-icon"><Stethoscope size={20} /></div>
              <h3>Add New Consultant</h3>
            </div>
            <div className="grid-2">
              <Input label="Account Name" value={newForm.name} onChange={(e) => setNewForm({ ...newForm, name: e.target.value })} required />
              <Input label="Display Name (e.g. Dr. ...)" value={newForm.professionalName} onChange={(e) => setNewForm({ ...newForm, professionalName: e.target.value })} required />
              <Input label="Email" type="email" value={newForm.email} onChange={(e) => setNewForm({ ...newForm, email: e.target.value })} required />
              <Input label="Phone" value={newForm.phone} onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })} />
              <Input label="Password" type="password" minLength={8} value={newForm.password} onChange={(e) => setNewForm({ ...newForm, password: e.target.value })} required />
              <Input label="Experience (Years)" type="number" min={0} value={newForm.experienceYears} onChange={(e) => setNewForm({ ...newForm, experienceYears: e.target.value })} />
              <Input label="Online Fee" type="number" min={0} value={newForm.onlineFee} onChange={(e) => setNewForm({ ...newForm, onlineFee: e.target.value })} required />
              <Input label="Clinic Fee" type="number" min={0} value={newForm.clinicFee} onChange={(e) => setNewForm({ ...newForm, clinicFee: e.target.value })} required />
            </div>
            <Input label="Clinic Address" value={newForm.clinicAddress} onChange={(e) => setNewForm({ ...newForm, clinicAddress: e.target.value })} />
            <Input label="Specializations (comma-separated)" value={newForm.specializations} onChange={(e) => setNewForm({ ...newForm, specializations: e.target.value })} />
            <Input label="Bio" as="textarea" value={newForm.bio} onChange={(e) => setNewForm({ ...newForm, bio: e.target.value })} />
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => setCreating(false)}>Cancel</Button>
              <Button type="submit" size="sm" loading={busy}>Create Consultant</Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
