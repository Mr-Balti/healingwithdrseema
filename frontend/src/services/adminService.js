import { api, qs, API_BASE, tokenStore } from './api.js';

export const adminService = {
  stats: () => api('/admin/stats'),

  // Users
  users: (p) => api(`/admin/users${qs(p)}`),
  setUserStatus: (id, status) => api(`/admin/users/${id}/status`, { method: 'PATCH', body: { status } }),
  updateUser: (id, body) => api(`/admin/users/${id}`, { method: 'PATCH', body }),

  // Therapists
  therapists: (p) => api(`/admin/therapists${qs(p)}`),
  createTherapist: (body) => api('/admin/therapists', { method: 'POST', body }),
  updateTherapist: (id, body) => api(`/admin/therapists/${id}`, { method: 'PATCH', body }),
  verify: (id, status, note) => api(`/admin/therapists/${id}/verification`, { method: 'PATCH', body: { status, note } }),

  // Schedule & Availability
  availability: (p) => api(`/admin/availability${qs(p)}`),
  generateAvailability: (body) => api('/admin/availability/generate', { method: 'POST', body }),
  bulkAvailability: (body) => api('/admin/availability/bulk', { method: 'PATCH', body }),
  updateSlot: (id, body) => api(`/admin/availability/${id}`, { method: 'PATCH', body }),
  deleteSlot: (id) => api(`/admin/availability/${id}`, { method: 'DELETE' }),

  // Appointments
  appointments: (p) => api(`/admin/appointments${qs(p)}`),
  createAppointment: (body) => api('/admin/appointments', { method: 'POST', body }),
  updateAppointmentStatus: (id, bookingStatus) => api(`/admin/appointments/${id}`, { method: 'PATCH', body: { bookingStatus } }),
  updateAppointmentDetails: (id, data) => api(`/admin/appointments/${id}`, { method: 'PATCH', body: data }),
  rescheduleAppointment: (id, availabilityId) => api(`/admin/appointments/${id}/reschedule`, { method: 'POST', body: { availabilityId } }),

  // Payments & Refunds
  payments: (p) => api(`/admin/payments${qs(p)}`),
  decidePayment: (id, decision) => api(`/admin/payments/${id}`, { method: 'PATCH', body: { decision } }),
  refunds: (p) => api(`/admin/refunds${qs(p)}`),
  decideRefund: (id, decision) => api(`/admin/refunds/${id}`, { method: 'PATCH', body: { decision } }),
  decideRefundWithFile: (id, formData) => api(`/admin/refunds/${id}`, { method: 'PATCH', body: formData }),

  // Settings & Email Test
  getSettings: () => api('/settings/admin'),
  updateSettings: (body) => api('/settings', { method: 'PUT', body }),
  testEmail: (to) => api('/settings/test-email', { method: 'POST', body: { to } }),

  // Logs & Support
  auditLogs: (p) => api(`/admin/audit-logs${qs(p)}`),
  support: (p) => api(`/admin/support${qs(p)}`),
  updateSupport: (id, body) => api(`/admin/support/${id}`, { method: 'PATCH', body }),
  deleteSupport: (id) => api(`/admin/support/${id}`, { method: 'DELETE' }),

  // Full control
  createUser: (body) => api('/admin/users', { method: 'POST', body }),
  deleteUser: (id) => api(`/admin/users/${id}`, { method: 'DELETE' }),
  forceLogoutUser: (id) => api(`/admin/users/${id}/force-logout`, { method: 'POST' }),
  resetUserPassword: (id, password) => api(`/admin/users/${id}/reset-password`, { method: 'POST', body: { password } }),
  deleteTherapist: (id) => api(`/admin/therapists/${id}`, { method: 'DELETE' }),
  editAppointmentDetails: (id, body) => api(`/admin/appointments/${id}/details`, { method: 'PATCH', body }),
  deleteAppointment: (id) => api(`/admin/appointments/${id}`, { method: 'DELETE' }),
  deletePayment: (id) => api(`/admin/payments/${id}`, { method: 'DELETE' }),
  broadcast: (body) => api('/admin/broadcast', { method: 'POST', body }),
  scheduleRules: (therapistId) => api(`/admin/schedule-rules${qs({ therapistId })}`),
  createScheduleRule: (body) => api('/admin/schedule-rules', { method: 'POST', body }),
  updateScheduleRule: (id, body) => api(`/admin/schedule-rules/${id}`, { method: 'PATCH', body }),
  deleteScheduleRule: (id) => api(`/admin/schedule-rules/${id}`, { method: 'DELETE' }),
  generateScheduleRule: (id) => api(`/admin/schedule-rules/${id}/generate`, { method: 'POST' }),

  // CSV export needs the auth header, so fetch as a blob and download it.
  exportCsv: async (type, params) => {
    const token = tokenStore.get();
    const res = await fetch(`${API_BASE}/admin/export/${type}${qs(params)}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Export failed. Please try again.');
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url; a.download = `${type}.csv`; a.click();
    URL.revokeObjectURL(url);
  },
};
