const configuredUrl = import.meta.env.VITE_API_URL?.trim();

export const API_BASE_URL = (configuredUrl || '/api').replace(/\/+$/, '');
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || '';

const email = import.meta.env.VITE_SUPPORT_EMAIL?.trim() ?? '';
const phone = import.meta.env.VITE_SUPPORT_PHONE?.trim() ?? '';
const dialNumber = phone.replace(/[ ().-]/g, '');
export const SUPPORT_EMAIL = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) ? email : '';
export const SUPPORT_PHONE = /^\+?\d{7,15}$/.test(dialNumber) ? { label: phone, href: `tel:${dialNumber}` } : null;
