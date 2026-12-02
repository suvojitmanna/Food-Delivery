const activeLocks = new Map();

export const withResourceLock = async (key, fn) => {
  const lockKey = String(key || "default");
  const prev = activeLocks.get(lockKey) || Promise.resolve();

  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });

  const tail = prev.then(() => next, () => next);
  activeLocks.set(lockKey, tail);

  try {
    await prev;
    return await fn();
  } finally {
    release();
    if (activeLocks.get(lockKey) === tail) {
      activeLocks.delete(lockKey);
    }
  }
};
