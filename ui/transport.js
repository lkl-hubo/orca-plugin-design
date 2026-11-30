// C2 原生 HTML 页面与 Orca Worker 的 IPC / 事件传输层

function getWindow() {
  return typeof window !== 'undefined' ? window : globalThis.window;
}

export function extractThemeScheme(payload) {
  if (payload === 'dark' || payload === 'light') return payload;
  if (payload && typeof payload === 'object') {
    const raw = payload.scheme ?? payload.theme ?? payload.mode ?? payload.colorScheme;
    if (raw === 'dark' || raw === 'light') return raw;
    if (typeof payload.isDark === 'boolean') return payload.isDark ? 'dark' : 'light';
    if (typeof payload.dark === 'boolean') return payload.dark ? 'dark' : 'light';
  }
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (root.classList.contains('dark')) return 'dark';
    if (root.classList.contains('light')) return 'light';
  }
  return '';
}

export function applyThemeScheme(scheme) {
  if (typeof document === 'undefined') return;
  if (scheme !== 'dark' && scheme !== 'light') return;
  document.documentElement.dataset.scheme = scheme;
}

export function base64ToUint8Array(base64) {
  const raw = atob(String(base64 || ''));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function subscribeEvent(target, event, handler) {
  if (!target || typeof target.on !== 'function' || typeof handler !== 'function') {
    return () => {};
  }
  const sub = target.on(event, handler);
  if (typeof sub === 'function') return sub;
  if (sub && typeof sub.dispose === 'function') return () => sub.dispose();
  if (typeof target.off === 'function') return () => target.off(event, handler);
  return () => {};
}

export function createGalleryTransport() {
  async function request(name, input = {}) {
    const reqFn = getWindow()?.orca?.plugin?.request;
    if (typeof reqFn !== 'function') {
      throw new Error(`Orca plugin IPC unavailable for ${name}`);
    }
    return reqFn(name, input);
  }

  function onRuntimeProgress(cb) {
    return subscribeEvent(getWindow()?.orca?.plugin, 'gallery.runtime.progress', cb);
  }

  function onWorkspaceChanged(cb) {
    const win = getWindow();
    const unsubPlugin = subscribeEvent(win?.orca?.plugin, 'gallery.workspace.changed', cb);
    const unsubHost = subscribeEvent(win?.orca, 'workspace.changed', cb);
    return () => {
      unsubPlugin();
      unsubHost();
    };
  }

  function onThemeChange(cb) {
    const win = getWindow();
    return subscribeEvent(win?.orca, 'theme', (payload) => {
      const scheme = extractThemeScheme(payload);
      if (scheme) applyThemeScheme(scheme);
      if (typeof cb === 'function') cb(scheme, payload);
    });
  }

  async function saveExportFile({ filename, mimeType, dataBase64 }) {
    const bytes = base64ToUint8Array(dataBase64);
    const safeName = filename || 'export.bin';
    const safeMime = mimeType || 'application/octet-stream';
    const saveAs = getWindow()?.orca?.files?.saveAs;
    if (typeof saveAs === 'function') {
      const result = await saveAs({
        suggestedName: safeName,
        mimeType: safeMime,
        data: bytes.buffer,
      });
      return { ok: !result?.canceled, via: 'orca.files.saveAs', result };
    }
    const blob = new Blob([bytes], { type: safeMime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, via: 'blob' };
  }

  async function openExternal(url) {
    if (!url) return false;
    const win = getWindow();
    const openExt = win?.orca?.shell?.openExternal;
    if (typeof openExt === 'function') {
      await openExt(url);
      return true;
    }
    if (typeof win?.open === 'function') {
      win.open(url, '_blank', 'noopener');
      return true;
    }
    return false;
  }

  return {
    request,
    bootstrap: () => request('gallery.bootstrap'),
    list: () => request('gallery.list'),
    thumbs: (roots) => request('gallery.thumbs', { roots }),
    open: (input) => request('gallery.open', input),
    create: (input) => request('gallery.create', input),
    update: (input) => request('gallery.update', input),
    rename: (input) => request('gallery.rename', input),
    delete: (input) => request('gallery.delete', input),
    del: (input) => request('gallery.delete', input),
    restore: (input) => request('gallery.restore', input),
    forget: (input) => request('gallery.forget', input),
    register: (input) => request('gallery.register', input),
    start: (input) => request('gallery.start', input),
    typesList: () => request('gallery.types.list'),
    typesToggle: (input) => request('gallery.types.toggle', input),
    typesTrustProject: (input) => request('gallery.types.trustProject', input),
    typesInstall: (input) => request('gallery.types.install', input),
    columnsList: () => request('gallery.columns.list'),
    columnsCreate: (input) => request('gallery.columns.create', input),
    columnsUpdate: (input) => request('gallery.columns.update', input),
    columnsDissolve: (input) => request('gallery.columns.dissolve', input),
    columnsAssign: (input) => request('gallery.columns.assign', input),
    columnsRemoveItem: (input) => request('gallery.columns.removeItem', input),
    runtimeStatus: () => request('gallery.runtime.status'),
    runtimeRetry: () => request('gallery.runtime.retry'),
    runtimeImport: (input) => request('gallery.runtime.import', input),
    voiceStatus: () => request('gallery.voice.status'),
    voiceWorkspaceDocs: () => request('gallery.voice.workspaceDocs'),
    voiceSave: (input) => request('gallery.voice.save', input),
    voiceLearn: (input) => request('gallery.voice.learn', input),
    voiceScanSessions: () => request('gallery.voice.scanSessions'),
    voicePurge: (input) => request('gallery.voice.purge', input),
    exportRender: (input) => request('gallery.exportRender', input),
    onRuntimeProgress,
    onWorkspaceChanged,
    onThemeChange,
    saveExportFile,
    openExternal,
  };
}
