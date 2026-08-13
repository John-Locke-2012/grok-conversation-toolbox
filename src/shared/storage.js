export function createStorage() {
  return Object.freeze({
    async get(key, fallback) {
      try {
        const value = localStorage.getItem(key);
        return value == null ? fallback : JSON.parse(value);
      } catch {
        return fallback;
      }
    },

    async set(key, value) {
      localStorage.setItem(key, JSON.stringify(value));
    },
  });
}
