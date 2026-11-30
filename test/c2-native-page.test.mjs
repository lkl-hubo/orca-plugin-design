import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function createMockOrca(extra = {}) {
  const commands = new Map();
  const panelHandlers = new Map();
  const eventHandlers = new Map();
  const posted = [];
  const hostCalls = [];
  const orca = {
    log: () => {},
    commands: { register: (id, fn) => { commands.set(id, fn); return { dispose: () => {} }; } },
    panels: {
      handle: (id, fn) => { panelHandlers.set(id, fn); return { dispose: () => {} }; },
      post: (event, payload) => { posted.push({ event, payload }); },
    },
    events: { on: (ev, fn) => { eventHandlers.set(ev, fn); return { dispose: () => {} }; } },
    host: {
      call: async (method, params) => {
        hostCalls.push({ method, params });
        if (method === 'workspace.list') return extra.workspaces || { workspaces: [] };
        if (method === 'workspace.readContext') return extra.context ?? null;
        if (method === 'navigation.openPage' && extra.openPageResult !== undefined) {
          return typeof extra.openPageResult === 'function'
            ? extra.openPageResult(params)
            : extra.openPageResult;
        }
        return {};
      },
    },
  };
  return { orca, commands, panelHandlers, eventHandlers, posted, hostCalls };
}

function makeWsCli(wsRef, tabPageId = 'tab-c2-1') {
  const cliCalls = [];
  const runCli = async (args) => {
    cliCalls.push(args);
    const currentWs = typeof wsRef === 'function' ? wsRef() : wsRef;
    if (args[0] === 'worktree' && args[1] === 'ps') {
      return {
        err: null,
        stdout: JSON.stringify({
          ok: true,
          result: {
            worktrees: [{
              isActive: true,
              hostId: 'local',
              path: currentWs,
              displayName: path.basename(currentWs),
              address: { worktree: `path:${currentWs}` },
            }],
          },
        }),
        stderr: '',
      };
    }
    if (args[0] === 'tab' && args[1] === 'list') {
      return { err: null, stdout: JSON.stringify({ ok: true, result: { tabs: [] } }), stderr: '' };
    }
    if (args[0] === 'tab' && args[1] === 'create') {
      return { err: null, stdout: JSON.stringify({ ok: true, result: { browserPageId: tabPageId } }), stderr: '' };
    }
    if (args[0] === 'tab' && args[1] === 'switch') {
      return { err: null, stdout: JSON.stringify({ ok: true, result: {} }), stderr: '' };
    }
    if (args[0] === 'tab' && args[1] === 'current') {
      return { err: null, stdout: JSON.stringify({ ok: true, result: { tab: { browserPageId: tabPageId } } }), stderr: '' };
    }
    return { err: null, stdout: '{}', stderr: '' };
  };
  return { cliCalls, runCli };
}

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

test('1. Manifest C2 原生页面配置校验：ui=html, entry=ui/gallery.html, layout=split-with-workspaces', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'orca-plugin.json'), 'utf8'));
  assert.ok(Array.isArray(manifest.contributes?.pages) && manifest.contributes.pages.length >= 1);
  const page = manifest.contributes.pages[0];
  assert.equal(page.id, 'studio');
  assert.equal(page.ui, 'html');
  assert.equal(page.entry, 'ui/gallery.html');
  assert.equal(page.layout, 'split-with-workspaces');
  assert.equal(page.sidebar?.placement, 'primary');
});

test('2. 静态 CSP 审计：ui/ 下禁止 iframe、127.0.0.1、EventSource 与外部 https:// 脚本或样式', () => {
  const uiDir = path.join(ROOT, 'ui');
  assert.equal(fs.existsSync(uiDir), true, 'ui/ directory must exist');
  const files = walkFiles(uiDir);
  assert.ok(files.length >= 4, 'ui/ must contain gallery.html, gallery.css, transport.js, gallery.js');

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(/<iframe\b/i.test(content), false, `CSP violation (<iframe) in ${rel}`);
    assert.equal(content.includes('http://127.0.0.1'), false, `CSP violation (http://127.0.0.1) in ${rel}`);
    assert.equal(/\bnew\s+EventSource\b/.test(content), false, `CSP violation (new EventSource) in ${rel}`);
    assert.equal(/<script[^>]+src=["']https?:\/\//i.test(content), false, `CSP violation (external script) in ${rel}`);
    assert.equal(/<link[^>]+href=["']https?:\/\//i.test(content), false, `CSP violation (external stylesheet) in ${rel}`);
    assert.equal(/@import\s+(?:url\()?["']?https?:\/\//i.test(content), false, `CSP violation (@import https) in ${rel}`);
    assert.equal(/url\(\s*["']?https?:\/\//i.test(content), false, `CSP violation (CSS url https) in ${rel}`);
  }
});

test('3. Worker 激活不预热 gallery-server.mjs（spawnFn 调用次数 === 0）', async () => {
  const tmpDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-c2-noprewarm-')));
  const wsDir = path.join(tmpDir, 'ws');
  const designHome = path.join(tmpDir, 'orca-design');
  const oaHome = path.join(tmpDir, 'oa-home');
  const runtimeDir = path.join(tmpDir, 'fake-runtime');
  fs.mkdirSync(wsDir, { recursive: true });
  fs.mkdirSync(designHome, { recursive: true });
  fs.mkdirSync(oaHome, { recursive: true });
  fs.mkdirSync(path.join(runtimeDir, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(runtimeDir, 'package.json'), JSON.stringify({
    name: 'oa-runtime',
    version: '1.0.0',
    openArtifact: { protocols: { min: 1, max: 1 } },
  }));
  fs.writeFileSync(path.join(runtimeDir, 'scripts', 'open-artifact.mjs'), '// stub\n');

  const prev = {
    ORCA_DESIGN_NO_PREWARM: process.env.ORCA_DESIGN_NO_PREWARM,
    ORCA_DESIGN_NO_SPAWN: process.env.ORCA_DESIGN_NO_SPAWN,
    ORCA_DESIGN_HOME: process.env.ORCA_DESIGN_HOME,
    OPEN_ARTIFACT_HOME: process.env.OPEN_ARTIFACT_HOME,
    ORCA_DESIGN_OA_RUNTIME: process.env.ORCA_DESIGN_OA_RUNTIME,
    ORCA_STATE_FILE: process.env.ORCA_STATE_FILE,
  };
  delete process.env.ORCA_DESIGN_NO_PREWARM;
  delete process.env.ORCA_DESIGN_NO_SPAWN;
  process.env.ORCA_DESIGN_HOME = designHome;
  process.env.OPEN_ARTIFACT_HOME = oaHome;
  process.env.ORCA_DESIGN_OA_RUNTIME = runtimeDir;
  const stateFile = path.join(tmpDir, 'state.json');
  process.env.ORCA_STATE_FILE = stateFile;

  let spawnCount = 0;
  let healthFetchCount = 0;
  const { orca } = createMockOrca();
  const { runCli } = makeWsCli(wsDir);

  try {
    const activate = (await import('../src/worker.js')).default;
    await activate(orca, {
      port: 39581,
      stateFile,
      profileDbPath: path.join(tmpDir, 'missing.db'),
      runCli,
      spawnFn: () => {
        spawnCount += 1;
        return { pid: 999901, unref: () => {}, on: () => {} };
      },
      fetchFn: async (url) => {
        if (String(url).includes('/api/health')) healthFetchCount += 1;
        throw new Error(`unexpected fetch during activate: ${url}`);
      },
    });
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(spawnCount, 0, 'activate must never prewarm/spawn gallery-server.mjs');
    assert.equal(healthFetchCount, 0, 'activate must never probe /api/health when prewarm is disabled');
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('4. prototype.gallery 与 studio.gallery.open 在 navigation.openPage 返回 opened:true 时零 CLI 与零 HTTP spawn', async () => {
  const tmpDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-c2-nav-')));
  const wsDir = path.join(tmpDir, 'ws');
  const designHome = path.join(tmpDir, 'orca-design');
  const oaHome = path.join(tmpDir, 'oa-home');
  fs.mkdirSync(wsDir, { recursive: true });
  fs.mkdirSync(designHome, { recursive: true });
  fs.mkdirSync(oaHome, { recursive: true });

  const prev = {
    ORCA_DESIGN_NO_PREWARM: process.env.ORCA_DESIGN_NO_PREWARM,
    ORCA_DESIGN_NO_SPAWN: process.env.ORCA_DESIGN_NO_SPAWN,
    ORCA_DESIGN_HOME: process.env.ORCA_DESIGN_HOME,
    OPEN_ARTIFACT_HOME: process.env.OPEN_ARTIFACT_HOME,
    ORCA_STATE_FILE: process.env.ORCA_STATE_FILE,
  };
  process.env.ORCA_DESIGN_NO_PREWARM = '1';
  process.env.ORCA_DESIGN_NO_SPAWN = '1';
  process.env.ORCA_DESIGN_HOME = designHome;
  process.env.OPEN_ARTIFACT_HOME = oaHome;
  const stateFile = path.join(tmpDir, 'state.json');
  process.env.ORCA_STATE_FILE = stateFile;

  let spawnCount = 0;
  const { orca, commands, panelHandlers, hostCalls } = createMockOrca({
    openPageResult: { opened: true },
  });
  const { cliCalls, runCli } = makeWsCli(wsDir);

  try {
    const activate = (await import('../src/worker.js')).default;
    await activate(orca, {
      port: 39582,
      stateFile,
      profileDbPath: path.join(tmpDir, 'missing.db'),
      runCli,
      spawnFn: () => {
        spawnCount += 1;
        return { pid: 999902, unref: () => {}, on: () => {} };
      },
      fetchFn: async (url) => {
        throw new Error(`unexpected fetch: ${url}`);
      },
    });
    // Wait for non-blocking initial resolveAndSyncWorkspace() if any, then reset call records
    await new Promise((r) => setTimeout(r, 50));
    cliCalls.length = 0;
    hostCalls.length = 0;

    const rCmd = await commands.get('prototype.gallery')();
    assert.equal(rCmd.ok, true);
    assert.equal(rCmd.mode, 'native-page');
    assert.equal(rCmd.pageId, 'studio');

    const rPanel = await panelHandlers.get('studio.gallery.open')();
    assert.equal(rPanel.ok, true);
    assert.equal(rPanel.mode, 'native-page');
    assert.equal(rPanel.pageId, 'studio');

    const openPageCalls = hostCalls.filter((c) => c.method === 'navigation.openPage');
    assert.equal(openPageCalls.length, 2);
    assert.deepEqual(openPageCalls[0].params, { pageId: 'studio' });
    assert.equal(cliCalls.length, 0, 'must not call any CLI commands when navigation.openPage succeeds');
    assert.equal(spawnCount, 0, 'must not spawn gallery-server.mjs');
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('5. 端到端 IPC：gallery.* 全链路内存执行（spawnFn === 0，无本地 HTTP 监听）', async () => {
  const tmpDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ps-c2-ipc-')));
  const wsA = path.join(tmpDir, 'ws-a');
  const wsB = path.join(tmpDir, 'ws-b');
  const outsideDir = path.join(tmpDir, 'outside');
  const designHome = path.join(tmpDir, 'orca-design');
  const oaHome = path.join(tmpDir, 'oa-home');
  fs.mkdirSync(wsA, { recursive: true });
  fs.mkdirSync(wsB, { recursive: true });
  fs.mkdirSync(outsideDir, { recursive: true });
  fs.mkdirSync(designHome, { recursive: true });
  fs.mkdirSync(oaHome, { recursive: true });

  const prev = {
    ORCA_DESIGN_NO_PREWARM: process.env.ORCA_DESIGN_NO_PREWARM,
    ORCA_DESIGN_NO_SPAWN: process.env.ORCA_DESIGN_NO_SPAWN,
    ORCA_DESIGN_NO_THUMB: process.env.ORCA_DESIGN_NO_THUMB,
    ORCA_DESIGN_HOME: process.env.ORCA_DESIGN_HOME,
    ORCA_DESIGN_LEGACY_HOME: process.env.ORCA_DESIGN_LEGACY_HOME,
    OPEN_ARTIFACT_HOME: process.env.OPEN_ARTIFACT_HOME,
    ORCA_DESIGN_OA_RUNTIME: process.env.ORCA_DESIGN_OA_RUNTIME,
    ORCA_DESIGN_OA_TGZ: process.env.ORCA_DESIGN_OA_TGZ,
    ORCA_STATE_FILE: process.env.ORCA_STATE_FILE,
  };
  process.env.ORCA_DESIGN_NO_PREWARM = '1';
  process.env.ORCA_DESIGN_NO_SPAWN = '1';
  process.env.ORCA_DESIGN_NO_THUMB = '1';
  process.env.ORCA_DESIGN_HOME = designHome;
  process.env.ORCA_DESIGN_LEGACY_HOME = path.join(tmpDir, 'legacy-home');
  process.env.OPEN_ARTIFACT_HOME = oaHome;
  delete process.env.ORCA_DESIGN_OA_RUNTIME;
  process.env.ORCA_DESIGN_OA_TGZ = path.join(tmpDir, 'missing-runtime.tgz');
  const stateFile = path.join(tmpDir, 'state.json');
  process.env.ORCA_STATE_FILE = stateFile;

  let currentWs = wsA;
  let spawnCount = 0;
  const { orca, panelHandlers, eventHandlers, posted } = createMockOrca();
  const { cliCalls, runCli } = makeWsCli(() => currentWs, 'browser-page-c2');

  try {
    const activate = (await import('../src/worker.js')).default;
    await activate(orca, {
      port: 39583,
      stateFile,
      profileDbPath: path.join(tmpDir, 'missing.db'),
      runCli,
      spawnFn: () => {
        spawnCount += 1;
        return { pid: 999903, unref: () => {}, on: () => {} };
      },
      fetchFn: async (url) => {
        throw new Error(`unexpected HTTP fetch during IPC test: ${url}`);
      },
    });

    const req = async (name, input) => {
      const fn = panelHandlers.get(name);
      assert.ok(fn, `panel handler ${name} must be registered synchronously`);
      return fn(input);
    };

    // 1) gallery.bootstrap
    const boot = await req('gallery.bootstrap');
    assert.equal(boot.ok, true);
    assert.ok(Array.isArray(boot.skills) && boot.skills.length >= 9);
    assert.ok(boot.str && boot.tints);

    // 2) gallery.list
    const list0 = await req('gallery.list');
    assert.equal(list0.ok, true);
    assert.equal(list0.workspaceRoot, wsA);
    assert.equal(Array.isArray(list0.artifacts), true);

    // 3) gallery.create -> update -> rename -> delete -> restore
    const createdCanvas = await req('gallery.create', { skill: 'design', name: 'c2-canvas' });
    assert.equal(createdCanvas.ok, true);
    assert.ok(createdCanvas.root);

    const updated = await req('gallery.update', { root: createdCanvas.root, skill: 'design', pinned: true, title: 'C2 Canvas' });
    assert.equal(updated.ok, true);

    const renamed = await req('gallery.rename', { skill: 'design', root: createdCanvas.root, name: 'C2 Canvas Renamed' });
    assert.equal(renamed.ok, true);
    const activeRoot = renamed.root || createdCanvas.root;

    const listAfterUpdate = await req('gallery.list');
    const foundCanvas = listAfterUpdate.artifacts.find((a) => a.root === activeRoot);
    assert.ok(foundCanvas, 'updated artifact must appear in gallery.list');
    assert.equal(foundCanvas.pinned, true);
    assert.equal(foundCanvas.title, 'C2 Canvas Renamed');

    const deleted = await req('gallery.delete', { root: activeRoot, moveFolder: true });
    assert.equal(deleted.ok, true);
    assert.ok(deleted.trash);
    const listAfterDelete = await req('gallery.list');
    assert.equal(listAfterDelete.artifacts.some((a) => a.root === activeRoot), false);

    const restored = await req('gallery.restore', { id: deleted.trash });
    assert.equal(restored.ok, true);
    const listAfterRestore = await req('gallery.list');
    assert.equal(listAfterRestore.artifacts.some((a) => a.root === activeRoot), true);

    // 4) gallery.thumbs: 合法 PNG 转 data:image/png;base64,... 且拒绝工作区外越权路径
    const thumbHash = crypto.createHash('sha256').update(activeRoot).digest('hex').slice(0, 24);
    const thumbsDir = path.join(designHome, 'thumbs');
    fs.mkdirSync(thumbsDir, { recursive: true });
    const pngBytes = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    fs.writeFileSync(path.join(thumbsDir, `${thumbHash}.png`), pngBytes);

    const outsideHash = crypto.createHash('sha256').update(outsideDir).digest('hex').slice(0, 24);
    fs.writeFileSync(path.join(thumbsDir, `${outsideHash}.png`), pngBytes);

    const thumbsRes = await req('gallery.thumbs', { roots: [activeRoot, outsideDir, '../etc/passwd'] });
    assert.equal(thumbsRes.ok, true);
    assert.equal(thumbsRes.thumbs[activeRoot], `data:image/png;base64,${pngBytes.toString('base64')}`);
    assert.equal(thumbsRes.thumbs[outsideDir], undefined, 'must reject outside workspace root');
    assert.equal(thumbsRes.thumbs['../etc/passwd'], undefined, 'must reject relative path traversal');

    // 5) gallery.columns.*
    const colCreated = await req('gallery.columns.create', { name: 'C2 Series', description: 'Weekly deck', defaultType: 'slides' });
    assert.equal(colCreated.ok, true);
    const seriesId = colCreated.column?.seriesId || colCreated.series?.seriesId || colCreated.seriesId;
    assert.ok(seriesId);

    const colList = await req('gallery.columns.list');
    assert.equal(colList.ok, true);
    assert.ok(colList.columns.some((c) => c.seriesId === seriesId));

    const colUpdated = await req('gallery.columns.update', { seriesId, pinned: true });
    assert.equal(colUpdated.ok, true);

    const colAssigned = await req('gallery.columns.assign', { root: activeRoot, seriesId, issueNumber: 1, skill: 'design' });
    assert.equal(colAssigned.ok, true);

    const colRemoved = await req('gallery.columns.removeItem', { root: activeRoot });
    assert.equal(colRemoved.ok, true);

    const colDissolved = await req('gallery.columns.dissolve', { seriesId });
    assert.equal(colDissolved.ok, true);

    // 6) gallery.types.list & gallery.voice.status
    const typesRes = await req('gallery.types.list');
    assert.equal(typesRes.ok, true);
    assert.ok(Array.isArray(typesRes.types) && typesRes.types.length >= 9);

    const voiceRes = await req('gallery.voice.status');
    assert.equal(voiceRes.ok, true);

    // 7) gallery.open: runtime_not_ready for shell artifact when runtime is not ready
    const openRuntimeMissing = await req('gallery.open', { skill: 'design', root: activeRoot });
    assert.equal(openRuntimeMissing.ok, false);
    assert.equal(openRuntimeMissing.code, 'runtime_not_ready');

    // 8) gallery.open: static page opens browser-tab via CLI tab create with file:// URL
    const pageDir = path.join(wsA, 'artifacts', 'static-page');
    fs.mkdirSync(pageDir, { recursive: true });
    fs.writeFileSync(path.join(pageDir, '.artifact.json'), JSON.stringify({ title: 'Static Page', skill: 'page' }));
    fs.writeFileSync(path.join(pageDir, 'index.html'), '<h1>Static C2</h1>');

    cliCalls.length = 0;
    const openStatic = await req('gallery.open', { skill: 'page', root: pageDir });
    assert.equal(openStatic.ok, true);
    assert.equal(openStatic.mode, 'browser-tab');
    assert.equal(openStatic.pageId, 'browser-page-c2');
    assert.ok(openStatic.url.startsWith('file://'), `static page should open file:// URL, got ${openStatic.url}`);
    const createCall = cliCalls.find((c) => c[0] === 'tab' && c[1] === 'create');
    assert.ok(createCall, 'gallery.open must invoke CLI tab create');
    assert.equal(createCall.includes('--split'), false);

    // 9) workspace.changed pushes gallery.workspace.changed
    posted.length = 0;
    currentWs = wsB;
    await eventHandlers.get('workspace.changed')?.();
    const wsPush = posted.find((p) => p.event === 'gallery.workspace.changed');
    assert.ok(wsPush, 'workspace.changed must post gallery.workspace.changed');
    assert.equal(wsPush.payload?.workspaceRoot, wsB);

    assert.equal(spawnCount, 0, 'entire C2 IPC suite must never spawn gallery-server.mjs');
    await new Promise((r) => setTimeout(r, 20));
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
