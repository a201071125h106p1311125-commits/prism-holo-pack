/* Guarded Firebase Realtime Database save adapter.
 * Without `window.FIREBASE_CONFIG`, this adapter stays disabled and the prototype keeps
 * using the existing localStorage save plus manual save-code export/import.
 */
(function (global) {
  'use strict';

  const FIREBASE_VERSION = '10.14.1';
  const FIREBASE_SCRIPTS = [
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app-compat.js`,
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth-compat.js`,
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-database-compat.js`
  ];

  const state = {
    initialized: false,
    status: 'disabled',
    uid: null,
    error: null,
    app: null,
    db: null,
    auth: null
  };
  let initPromise = null;
  let initToken = 0;

  function config() {
    return global.FIREBASE_CONFIG && typeof global.FIREBASE_CONFIG === 'object' ? global.FIREBASE_CONFIG : null;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (typeof document === 'undefined') return reject(new Error('document unavailable'));
      const existing = document.querySelector(`script[data-cloud-save="${CSS.escape(src)}"]`);
      if (existing) return existing.addEventListener('load', resolve, { once: true });
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.dataset.cloudSave = src;
      script.addEventListener('load', resolve, { once: true });
      script.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
      document.head.appendChild(script);
    });
  }

  function normalizePayload(payload) {
    if (!payload || typeof payload !== 'object') throw new Error('雲端存檔格式無效');
    const saveCode = typeof payload.saveCode === 'string' ? payload.saveCode : '';
    const updatedAt = Number(payload.updatedAt) || Date.now();
    const appVersion = typeof payload.appVersion === 'string' ? payload.appVersion.slice(0, 32) : '';
    if (!saveCode || saveCode.length > 200000) throw new Error('雲端存檔碼內容無效或過長');
    return { updatedAt, appVersion, saveCode };
  }

  async function ensureReady() {
    await init();
    if (state.status !== 'signed-in' || !state.uid || !state.db) {
      throw new Error(state.error || '雲端存檔尚未就緒');
    }
    return state.db.ref(`saves/${state.uid}`);
  }

  async function doInit() {
    const token = ++initToken;
    const stale = () => initToken !== token;
    state.initialized = true;
    state.status = 'pending';
    state.error = null;

    const firebaseConfig = config();
    if (!firebaseConfig) {
      state.status = 'disabled';
      return status();
    }

    try {
      if (typeof global.firebase === 'undefined') {
        for (const src of FIREBASE_SCRIPTS) await loadScript(src);
      }
      if (stale()) return status();
      if (!global.firebase?.initializeApp) {
        throw new Error('Firebase SDK 無法載入');
      }

      state.app = global.firebase.apps?.length ? global.firebase.app() : global.firebase.initializeApp(firebaseConfig);
      state.auth = global.firebase.auth();
      state.db = global.firebase.database();
      await state.auth.signInAnonymously();
      if (stale()) return status();
      state.uid = state.auth.currentUser?.uid || null;
      state.status = state.uid ? 'signed-in' : 'signed-out';
      state.error = null;
    } catch (error) {
      if (stale()) return status();
      state.status = 'error';
      state.error = error?.message || String(error);
    }
    return status();
  }

  function init(force = false) {
    if (force || !initPromise || (state.status === 'disabled' && config())) {
      initPromise = doInit();
    }
    return initPromise;
  }

  async function backup(payload) {
    const ref = await ensureReady();
    const normalized = normalizePayload(payload);
    await ref.set(normalized);
    state.status = 'synced';
    return normalized;
  }

  async function restore() {
    const ref = await ensureReady();
    const snapshot = await ref.get();
    if (!snapshot.exists()) return null;
    return normalizePayload(snapshot.val());
  }

  function status() {
    return {
      configured: Boolean(config()),
      initialized: state.initialized,
      status: state.status,
      uid: state.uid,
      error: state.error
    };
  }

  global.cloudSave = {
    init,
    backup,
    restore,
    status,
    isAvailable: () => Boolean(config())
  };
})(typeof window !== 'undefined' ? window : globalThis);
