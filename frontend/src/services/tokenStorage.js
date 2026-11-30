// Where the login token lives.
//   "Remember me" ticked  -> localStorage   (survives closing the browser)
//   not ticked            -> sessionStorage (gone when the tab closes)
// Storage can be blocked (private mode, strict settings), so every access is guarded.
const KEY = 'bank.token';

function read(store) {
  try {
    return store.getItem(KEY);
  } catch {
    return null;
  }
}

export const tokenStorage = {
  get() {
    return read(window.localStorage) || read(window.sessionStorage);
  },

  set(token, remember) {
    this.clear();
    try {
      (remember ? window.localStorage : window.sessionStorage).setItem(KEY, token);
    } catch {
      /* storage unavailable: the user stays logged in until the page reloads */
    }
  },

  clear() {
    try {
      window.localStorage.removeItem(KEY);
      window.sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};
