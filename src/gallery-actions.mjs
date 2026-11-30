// 设计中心 · 纯内存 IPC 动作处理器（无 HTTP 依赖，供 Worker 与单测复用）
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  setGalleryRuntimeContext,
  readState,
  listArtifactsViewsAsync,
  openSkillEditor,
  createExample,
  registerArtifact,
  startFromArtifact,
  listTypesInfo,
  getBootstrapData,
  getArtifactThumbs,
  forgetArtifactAction,
  listColumnsAction,
  createColumnAction,
  updateColumnAction,
  dissolveColumnAction,
  assignColumnAction,
  removeColumnItemAction,
  updateArtifactAction,
  deleteArtifactAction,
  restoreArtifactAction,
  renameArtifactAction,
  getRuntimeStatusAction,
  retryRuntimeAction,
  importRuntimeAction,
  toggleTypeAction,
  trustProjectTypesAction,
  installTypePackageAction,
  getVoiceStatusAction,
  listVoiceWorkspaceDocsAction,
  saveVoiceProfileAction,
  learnVoiceAction,
  scanVoiceSessionsAction,
  purgeVoiceAction,
  exportRenderAction,
} from './gallery-server.mjs';

function asObj(input) {
  return input && typeof input === 'object' && !Array.isArray(input) ? input : {};
}

export function createGalleryActions(deps = {}) {
  const applyContext = () => {
    const patch = {};
    if ('stateFile' in deps) patch.stateFile = deps.stateFile;
    if ('profileDbPath' in deps) patch.profileDbPath = deps.profileDbPath;
    if ('orcaBin' in deps) patch.orcaBin = deps.orcaBin;
    if ('cliEnv' in deps) patch.cliEnv = deps.cliEnv;
    if ('runCli' in deps) patch.runCli = deps.runCli;
    if (Object.keys(patch).length > 0) {
      setGalleryRuntimeContext(patch);
    }
  };

  const ensureWorkspace = async () => {
    applyContext();
    if (typeof deps.ensureWorkspaceSynced === 'function') {
      return await deps.ensureWorkspaceSynced();
    }
    if (typeof deps.resolveWorkspace === 'function') {
      return await deps.resolveWorkspace();
    }
    const s = readState();
    return {
      ok: Boolean(s.workspaceRoot),
      workspaceRoot: s.workspaceRoot || '',
      workspaceName: s.workspaceName || '',
    };
  };

  const bootstrap = async (input) => {
    applyContext();
    return getBootstrapData(asObj(input));
  };

  const list = async () => {
    applyContext();
    let wsRes = null;
    if (typeof deps.resolveWorkspace === 'function') {
      wsRes = await deps.resolveWorkspace();
    }
    const res = await listArtifactsViewsAsync();
    if (wsRes && !wsRes.ok) {
      return {
        ok: true,
        workspaceName: '',
        workspaceRoot: '',
        workspaceError: wsRes.error || '工作区未识别',
        artifacts: res.artifacts,
        columns: res.columns,
        types: res.types,
        runtime: res.runtime,
        voice: res.voice,
      };
    }
    return {
      ok: true,
      workspaceName: res.workspaceName,
      workspaceRoot: res.workspaceRoot,
      artifacts: res.artifacts,
      columns: res.columns,
      types: res.types,
      runtime: res.runtime,
      voice: res.voice,
    };
  };

  const thumbs = async (input) => {
    await ensureWorkspace();
    return getArtifactThumbs(asObj(input));
  };

  const open = async (input) => {
    applyContext();
    const args = asObj(input);
    let wsRes = null;
    if (typeof deps.resolveWorkspace === 'function') {
      wsRes = await deps.resolveWorkspace(args.wsPath);
      if (!wsRes.ok) {
        return { ok: false, code: wsRes.code, error: wsRes.error };
      }
    }

    const res = await openSkillEditor(args.skill, args.root);
    if (!res.ok) return res;

    let effectiveRoot = typeof args.root === 'string' && args.root ? args.root : (res.root || '');
    if (!effectiveRoot && res.url) {
      try {
        effectiveRoot = new URL(res.url, 'http://127.0.0.1').searchParams.get('root') || '';
      } catch { /* ignore */ }
    }

    let targetUrl = '';
    if (res.embedMode === 'static') {
      if (!effectiveRoot) {
        return { ok: false, error: '无法解析静态作品目录路径' };
      }
      targetUrl = pathToFileURL(path.join(effectiveRoot, 'index.html')).href;
    } else {
      const rawLink = res.pageUrl || res.url || '';
      if (rawLink.startsWith('/')) {
        targetUrl = new URL(rawLink, deps.galleryUrl || 'http://127.0.0.1:3480/').toString();
      } else {
        targetUrl = rawLink;
      }
    }

    if (typeof deps.openOrRevealMainTab === 'function') {
      const tabRes = await deps.openOrRevealMainTab(targetUrl, wsRes);
      if (!tabRes?.ok) {
        return {
          ok: false,
          error: tabRes?.error || '创建主对话区标签页失败',
          url: targetUrl,
          fallbackExternal: true,
        };
      }
      if (typeof deps.focusWorkspaceView === 'function') {
        await deps.focusWorkspaceView(wsRes);
      }
      return {
        ok: true,
        mode: 'browser-tab',
        id: res.id || '',
        url: targetUrl,
        viewUrl: res.url || targetUrl,
        pageUrl: res.pageUrl || '',
        pageId: tabRes.pageId,
        reused: Boolean(tabRes.reused),
        embedMode: res.embedMode,
        l1Mode: Boolean(res.l1Mode),
        newerRelease: Boolean(res.newerRelease),
      };
    }

    return {
      ...res,
      url: targetUrl || res.url,
    };
  };

  const create = async (input) => {
    const args = asObj(input);
    if (typeof deps.resolveWorkspace === 'function' && args.wsPath) {
      const wsRes = await deps.resolveWorkspace(args.wsPath);
      if (!wsRes.ok) return { ok: false, code: wsRes.code, error: wsRes.error };
    } else {
      await ensureWorkspace();
    }
    return await createExample(args.skill, args.name);
  };

  const update = async (input) => {
    await ensureWorkspace();
    return await updateArtifactAction(asObj(input));
  };

  const rename = async (input) => {
    await ensureWorkspace();
    return await renameArtifactAction(asObj(input));
  };

  const remove = async (input) => {
    await ensureWorkspace();
    return await deleteArtifactAction(asObj(input));
  };

  const restore = async (input) => {
    await ensureWorkspace();
    return await restoreArtifactAction(asObj(input));
  };

  const forget = async (input) => {
    await ensureWorkspace();
    return forgetArtifactAction(asObj(input));
  };

  const register = async (input) => {
    await ensureWorkspace();
    return registerArtifact(asObj(input));
  };

  const start = async (input) => {
    await ensureWorkspace();
    return await startFromArtifact(asObj(input));
  };

  const typesList = async () => {
    await ensureWorkspace();
    return await listTypesInfo(readState().workspaceRoot);
  };

  const typesToggle = async (input) => {
    applyContext();
    return toggleTypeAction(asObj(input));
  };

  const typesTrustProject = async (input) => {
    await ensureWorkspace();
    return trustProjectTypesAction(asObj(input));
  };

  const typesInstall = async (input) => {
    applyContext();
    return installTypePackageAction(asObj(input));
  };

  const columnsList = async () => {
    await ensureWorkspace();
    return listColumnsAction();
  };

  const columnsCreate = async (input) => {
    await ensureWorkspace();
    return createColumnAction(asObj(input));
  };

  const columnsUpdate = async (input) => {
    await ensureWorkspace();
    return updateColumnAction(asObj(input));
  };

  const columnsDissolve = async (input) => {
    await ensureWorkspace();
    return dissolveColumnAction(asObj(input));
  };

  const columnsAssign = async (input) => {
    await ensureWorkspace();
    return assignColumnAction(asObj(input));
  };

  const columnsRemoveItem = async (input) => {
    await ensureWorkspace();
    return removeColumnItemAction(asObj(input));
  };

  const runtimeStatus = async () => {
    applyContext();
    return getRuntimeStatusAction();
  };

  const runtimeRetry = async () => {
    applyContext();
    return retryRuntimeAction();
  };

  const runtimeImport = async (input) => {
    applyContext();
    return await importRuntimeAction(asObj(input));
  };

  const voiceStatus = async () => {
    applyContext();
    return getVoiceStatusAction();
  };

  const voiceWorkspaceDocs = async () => {
    await ensureWorkspace();
    return listVoiceWorkspaceDocsAction();
  };

  const voiceSave = async (input) => {
    applyContext();
    return saveVoiceProfileAction(asObj(input));
  };

  const voiceLearn = async (input) => {
    await ensureWorkspace();
    return await learnVoiceAction(asObj(input));
  };

  const voiceScanSessions = async () => {
    await ensureWorkspace();
    return await scanVoiceSessionsAction();
  };

  const voicePurge = async (input) => {
    applyContext();
    return purgeVoiceAction(asObj(input));
  };

  const exportRender = async (input) => {
    await ensureWorkspace();
    return await exportRenderAction(asObj(input));
  };

  const methods = {
    'gallery.bootstrap': bootstrap,
    'gallery.list': list,
    'gallery.thumbs': thumbs,
    'gallery.open': open,
    'gallery.create': create,
    'gallery.update': update,
    'gallery.rename': rename,
    'gallery.delete': remove,
    'gallery.restore': restore,
    'gallery.forget': forget,
    'gallery.register': register,
    'gallery.start': start,
    'gallery.types.list': typesList,
    'gallery.types.toggle': typesToggle,
    'gallery.types.trustProject': typesTrustProject,
    'gallery.types.install': typesInstall,
    'gallery.columns.list': columnsList,
    'gallery.columns.create': columnsCreate,
    'gallery.columns.update': columnsUpdate,
    'gallery.columns.dissolve': columnsDissolve,
    'gallery.columns.assign': columnsAssign,
    'gallery.columns.removeItem': columnsRemoveItem,
    'gallery.runtime.status': runtimeStatus,
    'gallery.runtime.retry': runtimeRetry,
    'gallery.runtime.import': runtimeImport,
    'gallery.voice.status': voiceStatus,
    'gallery.voice.workspaceDocs': voiceWorkspaceDocs,
    'gallery.voice.save': voiceSave,
    'gallery.voice.learn': voiceLearn,
    'gallery.voice.scanSessions': voiceScanSessions,
    'gallery.voice.purge': voicePurge,
    'gallery.exportRender': exportRender,
  };

  return {
    methods,
    setContext: (ctx) => setGalleryRuntimeContext(ctx),
    bootstrap,
    list,
    thumbs,
    open,
    create,
    update,
    rename,
    delete: remove,
    restore,
    forget,
    register,
    start,
    typesList,
    typesToggle,
    typesTrustProject,
    typesInstall,
    columnsList,
    columnsCreate,
    columnsUpdate,
    columnsDissolve,
    columnsAssign,
    columnsRemoveItem,
    runtimeStatus,
    runtimeRetry,
    runtimeImport,
    voiceStatus,
    voiceWorkspaceDocs,
    voiceSave,
    voiceLearn,
    voiceScanSessions,
    voicePurge,
    exportRender,
  };
}

export const GALLERY_ACTION_NAMES = Object.freeze([
  'gallery.bootstrap',
  'gallery.list',
  'gallery.thumbs',
  'gallery.open',
  'gallery.create',
  'gallery.update',
  'gallery.rename',
  'gallery.delete',
  'gallery.restore',
  'gallery.forget',
  'gallery.register',
  'gallery.start',
  'gallery.types.list',
  'gallery.types.toggle',
  'gallery.types.trustProject',
  'gallery.types.install',
  'gallery.columns.list',
  'gallery.columns.create',
  'gallery.columns.update',
  'gallery.columns.dissolve',
  'gallery.columns.assign',
  'gallery.columns.removeItem',
  'gallery.runtime.status',
  'gallery.runtime.retry',
  'gallery.runtime.import',
  'gallery.voice.status',
  'gallery.voice.workspaceDocs',
  'gallery.voice.save',
  'gallery.voice.learn',
  'gallery.voice.scanSessions',
  'gallery.voice.purge',
  'gallery.exportRender',
]);

export { setGalleryRuntimeContext };
