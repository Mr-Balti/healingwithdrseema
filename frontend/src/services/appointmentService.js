import { api, bookingKeys } from './api.js';

export const appointmentService = {
  // Guests receive a one-time secret key; keep it for this tab session so the checkout /
  // confirmation pages can prove they own the booking.
  create: async (body) => {
    const res = await api('/appointments', { method: 'POST', body });
    if (res?.accessKey && res?.appointment?._id) bookingKeys.set(res.appointment._id, res.accessKey);
    return res;
  },
  sendGuestEmailOtp: (email, name) => api('/appointments/guest-email-otp', { method: 'POST', body: { email, name } }),
  mine: () => api('/appointments/mine'),
  forTherapist: () => api('/appointments/therapist'),
  get: (id) => api(`/appointments/${id}`),
  cancel: (id) => api(`/appointments/${id}/cancel`, { method: 'POST' }),
  reschedule: (id, availabilityId) => api(`/appointments/${id}/reschedule`, { method: 'POST', body: { availabilityId } }),
  track: (identifier, verify) => api(`/appointments/track/${encodeURIComponent(identifier)}?verify=${encodeURIComponent(verify || '')}`),
  setStatus: (id, status) => api(`/appointments/${id}/status`, { method: 'PATCH', body: { status } }),
  setSession: (id, body) => api(`/appointments/${id}/session`, { method: 'PUT', body }),
};
