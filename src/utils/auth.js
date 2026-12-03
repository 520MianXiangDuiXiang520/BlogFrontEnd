import { errorMsg } from '@/utils/msg';
import router from '@/router';

export function getCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) {
    return '';
  }
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split('; ');
  for (const part of parts) {
    if (part.startsWith(prefix)) {
      try {
        return decodeURIComponent(part.slice(prefix.length));
      } catch {
        return part.slice(prefix.length);
      }
    }
  }
  return '';
}

export function removeCookie(name) {
  if (typeof document === 'undefined') {
    return;
  }
  document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
}

export function checkLogined() {
  const session = getCookie('SESSION_ID');
  return Boolean(session && session !== '');
}

export function checkAuth() {
  if (checkLogined()) {
    return true;
  }
  errorMsg('please login...');
  router.push('/');
  return false;
}
