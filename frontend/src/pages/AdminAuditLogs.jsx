import { useState } from 'react';
import { adminService } from '../services/adminService.js';
import useAsync from '../hooks/useAsync.js';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import { formatDateTime } from '../utils/formatDate.js';

export default function AdminAuditLogs() {
  const toast = useToast();
  const confirm = useConfirm();
  const logs = useAsync(() => adminService.auditLogs({}), []);
  const support = useAsync(() => adminService.support({}), []);
  const [replies, setReplies] = useState({});
  const [busy, setBusy] = useState(null);

  const act = async (id, body, okText) => {
    setBusy(id);
    try {
      const r = await adminService.updateSupport(id, body);
      toast.success(okText + (r.emailStatus && !r.emailStatus.sent ? ` (Email note: ${r.emailStatus.error})` : ''));
      support.reload();
    } catch (e) { toast.error(e.message); } finally { setBusy(null); }
  };

  const remove = async (m) => {
    const ok = await confirm({
      title: 'Delete Support Message?',
      message: `Delete "${m.subject}" from ${m.email}? This cannot be undone.`,
      confirmText: 'Delete', tone: 'danger',
    });
    if (!ok) return;
    try { await adminService.deleteSupport(m._id); toast.success('Message deleted.'); support.reload(); }
    catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <h1>Audit &amp; Support</h1>
      <h2>Support messages</h2>
      {support.loading ? <Loader /> : support.error ? <ErrorMessage>{support.error}</ErrorMessage>
        : !support.data.items.length ? <p>No messages yet.</p> : (
          <div className="list">
            {support.data.items.map((m) => (
              <div className="item" key={m._id} style={{ alignItems: 'flex-start', display: 'block' }}>
                <h3>{m.subject}{' '}
                  <span className={`badge ${m.status === 'resolved' ? 'badge-ok' : m.status === 'in_progress' ? 'badge-warn' : 'badge-danger'}`}>
                    {m.status.replace('_', ' ')}
                  </span>
                </h3>
                <p>{m.name} ({m.email}) — {formatDateTime(m.createdAt)}</p>
                <p style={{ color: 'inherit' }}>{m.message}</p>
                {m.reply && (
                  <p style={{ background: 'var(--aqua)', padding: '.6rem .8rem', borderRadius: 8 }}>
                    <strong>Your reply</strong> ({formatDateTime(m.repliedAt)}): {m.reply}
                  </p>
                )}
                <Input label="Reply (sent by email)" as="textarea"
                  value={replies[m._id] ?? ''}
                  onChange={(e) => setReplies({ ...replies, [m._id]: e.target.value })}
                  placeholder="Write your reply to the patient…" />
                <div className="btn-row">
                  <Button size="sm" loading={busy === m._id} disabled={!(replies[m._id] || '').trim()}
                    onClick={() => act(m._id, { reply: replies[m._id].trim(), status: 'resolved' }, 'Reply sent and marked resolved.')}>
                    Send Reply &amp; Resolve
                  </Button>
                  {m.status !== 'in_progress' && (
                    <Button size="sm" variant="secondary" onClick={() => act(m._id, { status: 'in_progress' }, 'Marked in progress.')}>In Progress</Button>
                  )}
                  {m.status !== 'resolved' && (
                    <Button size="sm" variant="secondary" onClick={() => act(m._id, { status: 'resolved' }, 'Marked resolved.')}>Resolve</Button>
                  )}
                  {m.status !== 'open' && (
                    <Button size="sm" variant="ghost" onClick={() => act(m._id, { status: 'open' }, 'Reopened.')}>Reopen</Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => remove(m)}>Delete</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      <h2 style={{ marginTop: '2.5rem' }}>Audit log</h2>
      {logs.loading ? <Loader /> : logs.error ? <ErrorMessage>{logs.error}</ErrorMessage>
        : !logs.data.items.length ? <p>No admin actions recorded yet.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th></tr></thead>
            <tbody>{logs.data.items.map((l) => (
              <tr key={l._id}><td>{formatDateTime(l.createdAt)}</td><td>{l.actorId?.email}</td>
                <td>{l.action}</td><td>{l.targetType} {l.targetId}</td></tr>
            ))}</tbody>
          </table></div>
        )}
    </>
  );
}
