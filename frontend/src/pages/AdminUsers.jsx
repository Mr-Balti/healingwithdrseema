import { useState } from 'react';
import { adminService } from '../services/adminService.js';
import useAsync from '../hooks/useAsync.js';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import { Edit3, X } from 'lucide-react';

export default function AdminUsers() {
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const { data, loading, error, reload } = useAsync(() => adminService.users({ q, role }), [q, role]);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);

  const toggle = async (u) => {
    const next = u.accountStatus === 'active' ? 'suspended' : 'active';
    const ok = await confirm({
      title: `${next === 'suspended' ? 'Suspend' : 'Reactivate'} Account?`,
      message: `Set ${u.email} to ${next}?`,
      confirmText: next === 'suspended' ? 'Suspend' : 'Reactivate',
      tone: next === 'suspended' ? 'danger' : 'primary',
    });
    if (!ok) return;
    try {
      await adminService.setUserStatus(u._id, next);
      toast.success(`User ${u.email} is now ${next}.`);
      reload();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminService.updateUser(editing._id, {
        name: editing.name.trim(),
        phone: editing.phone.trim(),
        emailVerified: Boolean(editing.emailVerified),
        accountStatus: editing.accountStatus,
      });
      toast.success('User details updated.');
      setEditing(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Users</h1>
      <div className="grid-2" style={{ maxWidth: 560 }}>
        <Input label="Search name, email or phone" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Input label="Role" as="select" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All</option>
          <option value="patient">Patients</option>
          <option value="therapist">Consultants</option>
          <option value="admin">Admins</option>
        </Input>
      </div>

      {loading ? <Loader /> : error ? <ErrorMessage>{error}</ErrorMessage> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Verified</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.phone || '-'}</td>
                  <td style={{ textTransform: 'capitalize' }}>{u.role}</td>
                  <td>{u.emailVerified ? <span className="badge badge-ok">Yes</span> : <span className="badge badge-warn">No</span>}</td>
                  <td>{u.accountStatus}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <Button size="sm" variant="secondary" onClick={() => setEditing({ ...u, phone: u.phone || '' })}>
                        <Edit3 size={14} /> Edit
                      </Button>
                      {u.role !== 'admin' && (
                        <Button size="sm" variant="ghost" onClick={() => toggle(u)}>
                          {u.accountStatus === 'active' ? 'Suspend' : 'Reactivate'}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setEditing(null); }}>
          <form className="form-card modal-card" onSubmit={saveEdit}>
            <button type="button" className="modal-close" onClick={() => setEditing(null)} aria-label="Close"><X size={20} /></button>
            <div className="modal-title">
              <div className="modal-icon"><Edit3 size={20} /></div>
              <h3>Edit User</h3>
            </div>
            <p className="modal-help">{editing.email}</p>
            <Input label="Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
            <Input label="Phone" value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
            {editing.role !== 'admin' && (
              <Input label="Account Status" as="select" value={editing.accountStatus} onChange={(e) => setEditing({ ...editing, accountStatus: e.target.value })}>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </Input>
            )}
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={Boolean(editing.emailVerified)}
                onChange={(e) => setEditing({ ...editing, emailVerified: e.target.checked })}
              />
              Email Verified
            </label>
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" size="sm" loading={busy}>Save</Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
