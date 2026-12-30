const storageKey = 'contact-flow-preview-forms';
const browserStorage = () => globalThis.sessionStorage;

export function readPreviewForms(getStorage = browserStorage) {
  try {
    const stored = JSON.parse(getStorage().getItem(storageKey) ?? '[]');
    if (!Array.isArray(stored)) return [];
    return stored.filter((form) => form && Number.isInteger(form.id) && typeof form.name === 'string' && typeof form.description === 'string' && typeof form.active === 'boolean');
  } catch {
    return [];
  }
}

export function writePreviewForms(forms, getStorage = browserStorage) {
  try {
    getStorage().setItem(storageKey, JSON.stringify(forms));
    return true;
  } catch {
    return false;
  }
}
