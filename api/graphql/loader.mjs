// A tiny DataLoader: collects every key requested in the same tick, loads them with one call to
// batchFn, and caches results for the rest of the request. One loader is created per request, so
// nothing is shared between students.
export function createLoader(batchFn) {
  const cache = new Map();
  let queue = null;

  return {
    load(key) {
      if (cache.has(key)) return cache.get(key);
      if (!queue) {
        queue = [];
        const batch = queue;
        queueMicrotask(() => {
          queue = null;
          const keys = batch.map((item) => item.key);
          Promise.resolve()
            .then(() => batchFn(keys))
            .then(
              (values) => batch.forEach((item, i) => item.resolve(values[i])),
              (error) => batch.forEach((item) => item.reject(error)),
            );
        });
      }
      const promise = new Promise((resolve, reject) => queue.push({ key, resolve, reject }));
      cache.set(key, promise);
      return promise;
    },
  };
}
