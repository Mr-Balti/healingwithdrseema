import { useState } from 'react';
import { adminService } from '../services/adminService.js';
import useAsync from '../hooks/useAsync.js';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import { formatDateTime } from '../utils/formatDate.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import BillModal from '../components/BillModal.jsx';
import Input from '../components/common/Input.jsx';

export default function AdminPayments() {
  const pay = useAsync(() => adminService.payments({ q }), [q]);
  const ref = useAsync(() => adminService.refunds({}), []);
  const toast = useToast();
  const confirm = useConfirm();
  const [msg, setMsg] = useState({ error: '', ok: '' });
  const [paymentActionLoading, setPaymentActionLoading] = useState(null);
  const [refundFiles, setRefundFiles] = useState({});
  const [refundLoading, setRefundLoading] = useState(null);
  const [bill, setBill] = useState(null);
  const [q, setQ] = useState('');
  const [refundAmounts, setRefundAmounts] = useState({});

  const backendBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

  const handleRefundAction = async (p, decision) => {
    if (decision === 'approve' && !refundFiles[p._id]) {
      const errMsg = 'Please attach the refund payment slip before approving.';
      setMsg({ error: errMsg, ok: '' });
      toast.error(errMsg);
      return;
    }

    const refundVal = p.displayRefundAmount ?? p.refundAmount ?? p.amount;
    const ok = await confirm({
      title: decision === 'approve' ? 'Approve & Process Refund?' : 'Reject Refund Request?',
      message: `${decision === 'approve' ? 'Approve and process' : 'Reject'} this refund of ${formatCurrency(refundVal, p.currency)}?`,
      confirmText: decision === 'approve' ? 'Approve Refund' : 'Reject Refund',
      tone: decision === 'approve' ? 'primary' : 'danger',
    });
    if (!ok) return;

    try {
      setRefundLoading(p._id);
      setMsg({ error: '', ok: '' });

      if (decision === 'approve') {
        const formData = new FormData();
        formData.append('decision', decision);
        if (refundAmounts[p._id]) formData.append('refundAmount', refundAmounts[p._id]);
        formData.append('receipt', refundFiles[p._id]);

        await adminService.decideRefundWithFile(p._id, formData);
      } else {
        await adminService.decideRefund(p._id, decision);
      }

      const okText = decision === 'approve' ? 'Refund approved and slip uploaded!' : 'Refund request rejected.';
      setMsg({ error: '', ok: okText });
      toast.success(okText);
      ref.reload();
      pay.reload();
    } catch (err) {
      setMsg({ error: err.message || 'Failed to process refund action.', ok: '' });
      toast.error(err.message || 'Failed to process refund action.');
    } finally {
      setRefundLoading(null);
    }
  };

  const decidePayment = async (p, decision) => {
    const actionLabel = decision === 'approve' ? 'Approve & Confirm' : 'Reject';
    const ok = await confirm({
      title: decision === 'approve' ? 'Approve Payment & Confirm Appointment?' : 'Reject Payment?',
      message: `${actionLabel} this payment of ${formatCurrency(p.amount, p.currency)}?`,
      confirmText: actionLabel,
      tone: decision === 'approve' ? 'primary' : 'danger',
    });
    if (!ok) return;
    try {
      setPaymentActionLoading(p._id);
      const res = await adminService.decidePayment(p._id, decision);
      let okText = decision === 'approve'
        ? 'Payment approved and appointment confirmed!'
        : 'Payment rejected and slot released.';
      if (decision === 'approve' && res?.emailStatus) {
        okText += res.emailStatus.sent
          ? ` Confirmation email sent to ${res.emailStatus.to || 'patient'}.`
          : ` (Email note: ${res.emailStatus.error || 'could not send'})`;
      }
      setMsg({ error: '', ok: okText });
      toast.success(okText);
      pay.reload();
      ref.reload();
    } catch (err) {
      setMsg({ error: err.message, ok: '' });
      toast.error(err.message);
    } finally {
      setPaymentActionLoading(null);
    }
  };

  return (
    <>
      <h1>Payments & Refunds</h1>
      <div className="btn-row no-print" style={{ alignItems: 'flex-end', marginBottom: '1rem' }}>
        <div style={{ minWidth: 260 }}>
          <Input label="Search patient, email, phone, ticket or reference" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button size="sm" variant="secondary" onClick={() => adminService.exportCsv('payments')}>Export Payments CSV</Button>
        <Button size="sm" variant="secondary" onClick={() => adminService.exportCsv('appointments')}>Export Appointments CSV</Button>
        <Button size="sm" variant="secondary" onClick={() => adminService.exportCsv('users')}>Export Users CSV</Button>
      </div>
      <ErrorMessage>{msg.error}</ErrorMessage>
      <ErrorMessage tone="ok">{msg.ok}</ErrorMessage>

      <h2>Refund Requests</h2>
      {ref.loading ? <Loader /> : ref.error ? <ErrorMessage>{ref.error}</ErrorMessage> : !ref.data.items.length ? <EmptyState title="No refund requests" text="When a patient asks for a refund, it will appear here." /> : (
        <div className="list">{ref.data.items.map((p) => {
          const finalRefundAmount = p.displayRefundAmount ?? p.refundAmount ?? p.amount;
          return (
            <div className="item" key={p._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3>
                  {formatCurrency(finalRefundAmount, p.currency)}{' '}
                  <small style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>(Paid: {formatCurrency(p.amount, p.currency)})</small>
                  {p.isMock && <span className="badge badge-warn" style={{ marginLeft: '8px' }}>TEST</span>}
                </h3>
                <p>{p.patientId?.name || p.appointmentId?.guestInfo?.name || 'Guest'} ({p.patientId?.email || p.appointmentId?.guestInfo?.email || 'N/A'})</p>
                <p>Refund status: <strong style={{ color: p.refundStatus === 'refunded' ? '#166534' : '#D97706' }}>{p.refundStatus}</strong></p>
                
                {p.refundReceiptUrl && (
                  <p style={{ marginTop: '0.5rem' }}>
                    <a href={p.refundReceiptUrl.startsWith('http') ? p.refundReceiptUrl : `${backendBase}${p.refundReceiptUrl}`} target="_blank" rel="noreferrer noopener" style={{ color: '#0369A1', fontWeight: 600, fontSize: '0.85rem' }}>
                      📄 View Uploaded Refund Slip
                    </a>
                  </p>
                )}
              </div>

              {p.refundStatus === 'requested' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Refund amount (partial allowed):</label>
                    <input type="number" min="0" max={p.amount} placeholder={String(finalRefundAmount)}
                      value={refundAmounts[p._id] ?? ''}
                      onChange={(e) => setRefundAmounts({ ...refundAmounts, [p._id]: e.target.value })}
                      style={{ width: 110, padding: '.35rem .5rem' }} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Attach Slip:</label>
                    <input 
                      type="file" 
                      accept="image/*,application/pdf"
                      onChange={(e) => setRefundFiles({ ...refundFiles, [p._id]: e.target.files[0] })}
                      style={{ fontSize: '0.8rem', maxWidth: '200px' }}
                    />
                  </div>
                  <div className="btn-row">
                    <Button 
                      size="sm" 
                      disabled={refundLoading === p._id} 
                      onClick={() => handleRefundAction(p, 'approve')}
                    >
                      {refundLoading === p._id ? 'Processing...' : '✓ Approve & Send Slip'}
                    </Button>
                    <Button 
                      size="sm" 
                      variant="secondary" 
                      disabled={refundLoading === p._id} 
                      onClick={() => handleRefundAction(p, 'reject')}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}</div>
      )}

      <h2 style={{ marginTop: '2.5rem' }}>All Consultation Payments</h2>
      {pay.loading ? <Loader /> : pay.error ? <ErrorMessage>{pay.error}</ErrorMessage> : !pay.data.items.length ? <EmptyState title="No payments found" text="No payment matches your search or filters. Try clearing the search to see all payments." /> : (
        <div className="table-wrap" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 760, borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ width: '15%' }}>Date</th>
                <th style={{ width: '22%' }}>Patient</th>
                <th style={{ width: '12%' }}>Amount</th>
                <th style={{ width: '15%' }}>Status</th>
                <th style={{ width: '10%' }}>Method</th>
                <th style={{ width: '15%' }}>Reference</th>
                <th style={{ width: '6%' }}>Slip</th>
                <th style={{ width: '15%' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pay.data.items.map((p) => {
                const isUnderReview = (p.paymentStatus === 'pending' && (p.needsReview || p.receiptUrl));
                const isPaid = p.paymentStatus === 'successful';
                const isFailed = p.paymentStatus === 'failed';
                const slip = p.receiptUrl || p.appointmentId?.paymentReceiptUrl || p.refundReceiptUrl;

                return (
                  <tr key={p._id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.85rem' }}>{formatDateTime(p.createdAt)}</td>
                    <td>
                      <strong>{p.patientId?.name || p.appointmentId?.guestInfo?.name || 'Guest Patient'}</strong>
                      <br />
                      <small style={{ color: 'var(--muted)' }}>
                        {p.patientId?.email || p.appointmentId?.guestInfo?.email || p.appointmentId?.guestInfo?.phone || ''}
                      </small>
                    </td>
                    <td style={{ fontWeight: 700 }}>{formatCurrency(p.amount, p.currency)}</td>
                    <td>
                      {isPaid ? (
                        <span className="badge badge-ok">PAID & VERIFIED</span>
                      ) : isUnderReview ? (
                        <span className="badge badge-warn">SLIP UNDER REVIEW</span>
                      ) : isFailed ? (
                        <span className="badge badge-danger">REJECTED / FAILED</span>
                      ) : p.paymentStatus === 'refunded' ? (
                        <span className="badge badge-ok">REFUNDED</span>
                      ) : (
                        <span className="badge badge-warn">PENDING</span>
                      )}
                    </td>
                    <td>
                      <span style={{ textTransform: 'uppercase', fontWeight: 600, fontSize: '0.85rem' }}>
                        {p.isMock ? 'MOCK' : (p.method || p.provider)}
                      </span>
                    </td>
                    <td style={{ wordBreak: 'break-all', fontFamily: 'monospace', fontSize: '0.8rem' }}>
                      {p.transactionReference || p.appointmentId?.ticketNumber || '-'}
                    </td>
                    <td>
                      {slip ? (
                        <a
                          href={slip.startsWith('http') ? slip : `${backendBase}${slip}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            background: '#E0F2FE',
                            color: '#0369A1',
                            fontWeight: 600,
                            padding: '4px 8px',
                            borderRadius: '4px',
                            textDecoration: 'none',
                            fontSize: '0.85rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          📄 View Slip
                        </a>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>-</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <Button size="sm" variant="secondary" onClick={() => setBill({ appointment: { ...(p.appointmentId || {}), amount: p.amount, currency: p.currency, patientId: p.patientId }, payment: p })}>
                        🧾 Bill
                      </Button>
                      {isUnderReview ? (
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <button
                            disabled={paymentActionLoading === p._id}
                            onClick={() => decidePayment(p, 'approve')}
                            style={{
                              background: '#28a745',
                              color: '#fff',
                              border: 'none',
                              padding: '4px 9px',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '0.82rem',
                              fontWeight: 600,
                            }}
                          >
                            {paymentActionLoading === p._id ? '...' : '✓ Accept'}
                          </button>
                          <button
                            disabled={paymentActionLoading === p._id}
                            onClick={() => decidePayment(p, 'reject')}
                            style={{
                              background: '#dc3545',
                              color: '#fff',
                              border: 'none',
                              padding: '4px 9px',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '0.82rem',
                              fontWeight: 600,
                            }}
                          >
                            {paymentActionLoading === p._id ? '...' : '✗ Reject'}
                          </button>
                        </div>
                      ) : isPaid ? (
                        <span style={{ color: '#28a745', fontWeight: 700, fontSize: '0.85rem' }}>✓ Accepted</span>
                      ) : isFailed ? (
                        <span style={{ color: '#dc3545', fontWeight: 700, fontSize: '0.85rem' }}>✗ Rejected</span>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>-</span>
                      )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {bill && <BillModal appointment={bill.appointment} payment={bill.payment} onClose={() => setBill(null)} />}
    </>
  );
}