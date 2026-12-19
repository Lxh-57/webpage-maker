export const api = window.webcraft;

export function $(selector, root = document) {
  return root.querySelector(selector);
}

export function $$(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function debounce(fn, wait = 200) {
  let timer = null;
  const wrapped = (...args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, wait);
  };
  wrapped.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  wrapped.flush = (...args) => {
    if (timer) clearTimeout(timer);
    timer = null;
    fn(...args);
  };
  return wrapped;
}

export function friendlyError(error) {
  let message = String((error && error.message) || error || '操作失败');
  message = message.replace(/^Error invoking remote method '[^']+':\s*/i, '');
  message = message.replace(/^Error:\s*/i, '');
  return message;
}

let toastId = 0;
export function toast(message, type = 'info', duration = 2600) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const id = `toast-${++toastId}`;
  const node = document.createElement('div');
  node.className = `toast toast-${type}`;
  node.id = id;
  const dot = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';
  node.innerHTML = `<span class="toast-dot">${dot}</span><span class="toast-msg">${escapeHtml(message)}</span>`;
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('show'));
  setTimeout(() => {
    node.classList.remove('show');
    setTimeout(() => node.remove(), 240);
  }, duration);
}

export function greetingWord(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return '早上';
  if (hour >= 12 && hour < 18) return '中午';
  return '晚上';
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function invoke(fn, ...args) {
  try {
    return await fn(...args);
  } catch (error) {
    toast(friendlyError(error), 'error', 3600);
    throw error;
  }
}
