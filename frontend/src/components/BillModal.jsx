import { Printer, X } from 'lucide-react';
import Invoice from './Invoice.jsx';
import Button from './common/Button.jsx';
import { useSettings } from '../context/SettingsContext.jsx';

/** Admin bill preview: same A4 invoice the patient sees, print-ready. */
export default function BillModal({ appointment, payment, onClose }) {
  const { settings } = useSettings();
  if (!appointment) return null;
  const phone = (appointment.guestInfo?.phone || appointment.patientId?.phone || '').replace(/\D/g, '');
  const waText = encodeURIComponent(
    `Assalam-o-Alaikum, your consultation bill ${payment?.receiptNumber || ''} `
    + `for appointment ${appointment.ticketNumber || ''} is ready. `
    + `Amount: ${payment?.amount ?? appointment.amount} ${appointment.currency || 'PKR'}. Thank you.`,
  );
  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ maxWidth: 880, width: '96vw', maxHeight: '92vh', overflowY: 'auto', padding: '1rem' }}>
        <div className="btn-row no-print" style={{ justifyContent: 'flex-end', marginBottom: '.75rem' }}>
          {phone && (
            <a className="btn btn-secondary btn-sm" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/${phone.startsWith('92') ? phone : `92${phone.replace(/^0/, '')}`}?text=${waText}`}>
              WhatsApp bill summary
            </a>
          )}
          <Button size="sm" onClick={() => window.print()}><Printer size={15} /> Print Bill (A4)</Button>
          <Button size="sm" variant="ghost" onClick={onClose} aria-label="Close bill"><X size={18} /></Button>
        </div>
        <Invoice appointment={appointment} payment={payment} settings={settings} />
      </div>
    </div>
  );
}
