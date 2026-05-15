// storage.js — Unified localStorage manager for ARIA

const Storage = (() => {
  const PREFIX = 'aria_';

  const get = (key, fallback = null) => {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  };

  const set = (key, value) => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch { return false; }
  };

  const remove = (key) => {
    localStorage.removeItem(PREFIX + key);
  };

  const clearAll = () => {
    Object.keys(localStorage)
      .filter(k => k.startsWith(PREFIX))
      .forEach(k => localStorage.removeItem(k));
  };

  const exportAll = () => {
    const data = {};
    Object.keys(localStorage)
      .filter(k => k.startsWith(PREFIX))
      .forEach(k => {
        try { data[k.replace(PREFIX, '')] = JSON.parse(localStorage.getItem(k)); }
        catch { data[k.replace(PREFIX, '')] = localStorage.getItem(k); }
      });
    return data;
  };

  return { get, set, remove, clearAll, exportAll };
})();