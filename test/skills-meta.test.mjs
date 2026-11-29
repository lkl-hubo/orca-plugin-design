import test from 'node:test';
import assert from 'node:assert/strict';
import { detectHostAppFolder, resolveHostCli, resolveHostUserData, resolveProfileDb } from '../src/skills-meta.mjs';
import { resolveOrcaBin } from '../src/workspace-resolver.mjs';
import { scanOrcaSessionsForVoice } from '../src/voice-store.mjs';

const makeExists = (paths) => (p) => paths.has(p);

test('env ORCA_CLI_COMMAND overrides platform detection', () => {
  assert.equal(
    resolveHostCli('/any/plugin', {
      platform: 'linux',
      env: { ORCA_CLI_COMMAND: '  /custom/bin/pms  ' },
      existsSync: () => false,
    }),
    '/custom/bin/pms'
  );
});

test('macOS: packaged LKL-PMStudio prefers pms over Orca even if both exist', () => {
  const pmsBin = '/Applications/LKL-PMStudio.app/Contents/Resources/bin/pms';
  const orcaBin = '/Applications/Orca.app/Contents/Resources/bin/orca';
  const got = resolveHostCli('/Users/u/Library/Application Support/LKL-PMStudio/plugins/prototype-studio', {
    platform: 'darwin',
    execPath: '/usr/local/bin/node',
    env: { HOME: '/Users/u' },
    existsSync: makeExists(new Set([pmsBin, orcaBin])),
  });
  assert.equal(got, pmsBin);
});

test('Windows: resolves pms.cmd from resourcesPath or LOCALAPPDATA under node child process', () => {
  const localBin = 'C:\\Users\\u\\AppData\\Local\\Programs\\LKL-PMStudio\\resources\\bin\\pms.cmd';
  const got = resolveHostCli('C:\\Users\\u\\AppData\\Roaming\\LKL-PMStudio\\plugins\\prototype-studio', {
    platform: 'win32',
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    env: { LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local', ProgramFiles: 'C:\\Program Files' },
    existsSync: makeExists(new Set([localBin])),
  });
  assert.equal(got, localBin);

  const resBin = 'D:\\PMStudio\\resources\\bin\\pms.cmd';
  assert.equal(
    resolveHostCli('C:\\any\\plugin', {
      platform: 'win32',
      execPath: 'C:\\Program Files\\nodejs\\node.exe',
      resourcesPath: 'D:\\PMStudio\\resources',
      env: {},
      existsSync: makeExists(new Set([resBin])),
    }),
    resBin
  );
});

test('Windows: falls back to pms.cmd when no binary exists on disk', () => {
  const got = resolveHostCli('C:\\Users\\u\\AppData\\Roaming\\LKL-PMStudio\\plugins\\prototype-studio', {
    platform: 'win32',
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    env: {},
    existsSync: () => false,
  });
  assert.equal(got, 'pms.cmd');
});

test('Linux: resolves /opt/LKL-PMStudio/resources/bin/pms and falls back to pms', () => {
  const optBin = '/opt/LKL-PMStudio/resources/bin/pms';
  assert.equal(
    resolveHostCli('/home/u/.config/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u' },
      existsSync: makeExists(new Set([optBin])),
    }),
    optBin
  );
  assert.equal(
    resolveHostCli('/home/u/.config/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u' },
      existsSync: () => false,
    }),
    'pms'
  );
});

test('Dev workspace (PMStudio repo): detects LKL-PMStudio and never falls back to orca', () => {
  const pluginRoot = '/repo/PMStudio/resources/plugins/seeds/lklbescooperation.prototype-studio';
  assert.equal(
    detectHostAppFolder(pluginRoot, { execPath: '/repo/PMStudio/node_modules/electron/dist/Electron', env: {} }),
    'LKL-PMStudio'
  );
  assert.equal(
    resolveHostCli(pluginRoot, { platform: 'darwin', execPath: '/usr/local/bin/node', env: {}, existsSync: () => false }),
    'pms'
  );
  assert.equal(
    resolveHostUserData(pluginRoot, { platform: 'darwin', execPath: '/usr/local/bin/node', env: { HOME: '/Users/u' } }),
    '/Users/u/Library/Application Support/LKL-PMStudio'
  );
});

test('detectHostAppFolder: recognizes resourcesPath, ORCA_USER_DATA, and pms CLI env', () => {
  assert.equal(
    detectHostAppFolder('/tmp/plugin', { execPath: '/usr/bin/node', resourcesPath: '/opt/LKL-PMStudio/resources', env: {} }),
    'LKL-PMStudio'
  );
  assert.equal(
    detectHostAppFolder('/tmp/plugin', { execPath: '/usr/bin/node', env: { ORCA_USER_DATA: '/Users/u/Library/Application Support/LKL-PMStudio' } }),
    'LKL-PMStudio'
  );
  assert.equal(
    detectHostAppFolder('/tmp/plugin', { execPath: '/usr/bin/node', env: { ORCA_CLI_COMMAND: 'C:\\bin\\pms-dev.cmd' } }),
    'LKL-PMStudio'
  );
  assert.equal(
    detectHostAppFolder('/tmp/plugin', { execPath: '/Applications/Orca.app/Contents/MacOS/Orca', env: {} }),
    'orca'
  );
});

test('macOS: resolves execPath .app bundle, ~/Applications, and Orca host priority', () => {
  const bundleBin = '/Custom/LKL-PMStudio.app/Contents/Resources/bin/pms';
  assert.equal(
    resolveHostCli('/tmp/plugin', {
      platform: 'darwin',
      execPath: '/Custom/LKL-PMStudio.app/Contents/Frameworks/Helper.app/Contents/MacOS/Helper',
      env: { HOME: '/Users/u' },
      existsSync: makeExists(new Set([bundleBin])),
    }),
    bundleBin
  );

  const userAppBin = '/Users/u/Applications/LKL-PMStudio.app/Contents/Resources/bin/pms';
  assert.equal(
    resolveHostCli('/Users/u/Library/Application Support/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'darwin',
      execPath: '/usr/local/bin/node',
      env: { HOME: '/Users/u' },
      existsSync: makeExists(new Set([userAppBin])),
    }),
    userAppBin
  );

  const orcaBin = '/Applications/Orca.app/Contents/Resources/bin/orca';
  const pmsBin = '/Applications/LKL-PMStudio.app/Contents/Resources/bin/pms';
  assert.equal(
    resolveHostCli('/Users/u/Library/Application Support/orca/plugins/prototype-studio', {
      platform: 'darwin',
      execPath: '/usr/local/bin/node',
      env: { HOME: '/Users/u' },
      existsSync: makeExists(new Set([pmsBin, orcaBin])),
    }),
    orcaBin
  );
});

test('Windows: resolves ProgramFiles and Orca fallback', () => {
  const pfBin = 'C:\\Program Files\\LKL-PMStudio\\resources\\bin\\pms.exe';
  assert.equal(
    resolveHostCli('C:\\Users\\u\\AppData\\Roaming\\LKL-PMStudio\\plugins\\prototype-studio', {
      platform: 'win32',
      execPath: 'C:\\Program Files\\nodejs\\node.exe',
      env: { ProgramFiles: 'C:\\Program Files' },
      existsSync: makeExists(new Set([pfBin])),
    }),
    pfBin
  );
  assert.equal(
    resolveHostCli('C:\\Users\\u\\AppData\\Roaming\\orca\\plugins\\prototype-studio', {
      platform: 'win32',
      execPath: 'C:\\Program Files\\nodejs\\node.exe',
      env: {},
      existsSync: () => false,
    }),
    'orca.cmd'
  );
});

test('Linux: resolves APPDIR, /usr/lib, ~/.local/bin, and Orca fallback to orca-ide', () => {
  const appDirBin = '/tmp/.mount_PMS/resources/bin/pms';
  assert.equal(
    resolveHostCli('/home/u/.config/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u', APPDIR: '/tmp/.mount_PMS' },
      existsSync: makeExists(new Set([appDirBin])),
    }),
    appDirBin
  );

  const usrLibBin = '/usr/lib/lkl-pmstudio/resources/bin/pms';
  assert.equal(
    resolveHostCli('/home/u/.config/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u' },
      existsSync: makeExists(new Set([usrLibBin])),
    }),
    usrLibBin
  );

  const localBin = '/home/u/.local/bin/pms';
  assert.equal(
    resolveHostCli('/home/u/.config/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u' },
      existsSync: makeExists(new Set([localBin])),
    }),
    localBin
  );

  assert.equal(
    resolveHostCli('/home/u/.config/orca/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u' },
      existsSync: () => false,
    }),
    'orca-ide'
  );
});

test('resolveOrcaBin keeps legacy signature and delegates to resolveHostCli', () => {
  const pmsBin = '/Applications/LKL-PMStudio.app/Contents/Resources/bin/pms';
  assert.equal(
    resolveOrcaBin(
      { HOME: '/Users/u' },
      { platform: 'darwin', execPath: '/Applications/LKL-PMStudio.app/Contents/MacOS/LKL-PMStudio' },
      makeExists(new Set([pmsBin]))
    ),
    pmsBin
  );
  assert.equal(
    resolveOrcaBin(
      {},
      { platform: 'win32', execPath: 'C:\\Program Files\\LKL-PMStudio\\LKL-PMStudio.exe' },
      () => false
    ),
    'pms.cmd'
  );
});

test('resolveHostUserData and resolveProfileDb derive installed host directory without hardcoding orca', () => {
  assert.equal(
    resolveHostUserData('/Users/u/Library/Application Support/LKL-PMStudio/plugins/lklbescooperation.prototype-studio', {
      platform: 'darwin',
      execPath: '/usr/local/bin/node',
      env: { HOME: '/Users/u' },
    }),
    '/Users/u/Library/Application Support/LKL-PMStudio'
  );
  assert.equal(
    resolveProfileDb('/Users/u/Library/Application Support/LKL-PMStudio/plugins/lklbescooperation.prototype-studio', {
      platform: 'darwin',
      execPath: '/usr/local/bin/node',
      env: { HOME: '/Users/u' },
      existsSync: () => false,
      readdirSync: () => [],
    }),
    '/Users/u/Library/Application Support/LKL-PMStudio/profiles/local-default/profile-state.db'
  );
});

test('scanOrcaSessionsForVoice uses resolved CLI instead of hardcoded Orca.app path', async () => {
  const prev = process.env.ORCA_CLI_COMMAND;
  process.env.ORCA_CLI_COMMAND = '/custom/bin/pms';
  let capturedBin = '';
  try {
    await scanOrcaSessionsForVoice('/tmp/ws', {
      execOrca: async (bin) => {
        capturedBin = bin;
        return { err: null, stdout: JSON.stringify({ result: { agents: [] } }), stderr: '' };
      },
    });
    assert.equal(capturedBin, '/custom/bin/pms');
  } finally {
    if (prev === undefined) delete process.env.ORCA_CLI_COMMAND;
    else process.env.ORCA_CLI_COMMAND = prev;
  }
});
