function readStorage(storage, key) {
  try {
    return window[storage].getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(storage, key, value) {
  try {
    if (value === null) window[storage].removeItem(key);
    else window[storage].setItem(key, value);
  } catch {
    // Storage may be disabled. Keep using the current in-memory state.
  }
}

export const readLocal = (key) => readStorage('localStorage', key);
export const writeLocal = (key, value) => writeStorage('localStorage', key, value);
export const readSession = (key) => readStorage('sessionStorage', key);
export const writeSession = (key, value) => writeStorage('sessionStorage', key, value);
