import { api } from './api.js';

export const authService = {
  sendSignupOtp: (body) => api('/auth/send-otp', { method: 'POST', body }),
  verifySignupOtp: (body) => api('/auth/verify-otp', { method: 'POST', body }),
  register: (body) => api('/auth/register', { method: 'POST', body }),
  login: (body) => api('/auth/login', { method: 'POST', body }),
  googleLogin: (credential) => api('/auth/google', { method: 'POST', body: { credential } }),
  appleLogin: (body) => api('/auth/apple', { method: 'POST', body }),
  logout: () => api('/auth/logout', { method: 'POST' }),
  me: () => api('/auth/me'),
  updateProfile: (body) => api('/auth/profile', { method: 'PATCH', body }),
  forgotPassword: (body) => api('/auth/forgot-password', { method: 'POST', body }),
  resetPassword: (body) => api('/auth/reset-password', { method: 'POST', body }),
  changePassword: (body) => api('/auth/change-password', { method: 'POST', body }),
  totpStatus: () => api('/auth/2fa/status'),
  totpSetup: () => api('/auth/2fa/setup', { method: 'POST' }),
  totpEnable: (code) => api('/auth/2fa/enable', { method: 'POST', body: { code } }),
  totpDisable: (code) => api('/auth/2fa/disable', { method: 'POST', body: { code } }),
  contact: (body) => api('/support', { method: 'POST', body }),
  notifications: () => api('/notifications'),
};
