import { api, qs } from './api.js';
export const therapistService = {
  primary: async () => {
    const res = await api('/therapists/primary');
    return res?.consultant || res?.therapist || res?.data || res;
  },
  list: (params) => api(`/therapists${qs(params)}`),
  get: (id) => api(`/therapists/${id}`),
  availability: (id) => api(`/therapists/${id}/availability`),
  myProfile: () => api('/therapists/me/profile'),
  updateMyProfile: (body) => api('/therapists/me/profile', { method: 'PATCH', body }),
  myAvailability: () => api('/therapists/me/availability'),
  addAvailability: (body) => api('/therapists/me/availability', { method: 'POST', body }),
  deleteAvailability: (id) => api(`/therapists/me/availability/${id}`, { method: 'DELETE' }),
};
