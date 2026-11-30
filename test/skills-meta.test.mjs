import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectHostAppFolder,
  resolveHostCli,
  resolveHostUserDataPath,
  buildHostCliEnv,
} from '../src/skills-meta.mjs';
import { resolveOrcaBin } from '../src/workspace-resolver.mjs';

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
    execPath: '/usr/local/bin/node', // 模拟 gallery-server 独立 node 子进程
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

  const resBin = 'D:\\Apps\\LKL-PMStudio\\resources\\bin\\pms.cmd';
  const fromRes = resolveHostCli('C:\\Users\\u\\AppData\\Roaming\\LKL-PMStudio\\plugins\\prototype-studio', {
    platform: 'win32',
    execPath: 'C:\\Program Files\\nodejs\\node.exe',
    resourcesPath: 'D:\\Apps\\LKL-PMStudio\\resources',
    env: { LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local', ProgramFiles: 'C:\\Program Files' },
    existsSync: makeExists(new Set([resBin, localBin])),
  });
  assert.equal(fromRes, resBin);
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
  assert.equal(detectHostAppFolder(pluginRoot, { execPath: '/repo/PMStudio/node_modules/electron/dist/Electron' }), 'LKL-PMStudio');
  assert.equal(
    resolveHostCli(pluginRoot, { platform: 'darwin', execPath: '/usr/local/bin/node', env: {}, existsSync: () => false }),
    'pms'
  );
});

test('detectHostAppFolder: recognizes resourcesPath, ORCA_USER_DATA, and pms CLI env', () => {
  assert.equal(
    detectHostAppFolder('/neutral/plugin', {
      execPath: '/usr/bin/node',
      resourcesPath: '/opt/PMStudio/resources',
      env: {},
    }),
    'LKL-PMStudio'
  );
  assert.equal(
    detectHostAppFolder('/neutral/plugin', {
      execPath: '/usr/bin/node',
      resourcesPath: '',
      env: { ORCA_USER_DATA: '/Users/u/Library/Application Support/LKL-PMStudio' },
    }),
    'LKL-PMStudio'
  );
  assert.equal(
    detectHostAppFolder('/neutral/plugin', {
      execPath: '/usr/bin/node',
      resourcesPath: '',
      env: { ORCA_CLI_COMMAND: 'C:\\tools\\pms-dev.cmd' },
    }),
    'LKL-PMStudio'
  );
  assert.equal(
    detectHostAppFolder('/neutral/plugin', {
      execPath: '/usr/bin/node',
      resourcesPath: '',
      env: { ORCA_CLI_COMMAND: '/usr/local/bin/orca' },
    }),
    'orca'
  );
});

test('macOS: resolves execPath .app bundle, ~/Applications, and Orca host priority', () => {
  const appExecBin = '/Custom/LKL-PMStudio.app/Contents/Resources/bin/pms';
  assert.equal(
    resolveHostCli('/Users/u/Library/Application Support/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'darwin',
      execPath: '/Custom/LKL-PMStudio.app/Contents/MacOS/LKL-PMStudio',
      env: { HOME: '/Users/u' },
      existsSync: makeExists(new Set([appExecBin, '/Applications/LKL-PMStudio.app/Contents/Resources/bin/pms'])),
    }),
    appExecBin
  );

  const userAppBin = '/Users/u/Applications/LKL-PMStudio.app/Contents/Resources/bin/pms';
  assert.equal(
    resolveHostCli('/Users/u/Library/Application Support/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'darwin',
      execPath: '/usr/local/bin/node',
      env: { HOME: '/Users/u' },
      existsSync: makeExists(new Set([userAppBin, '/Applications/Orca.app/Contents/Resources/bin/orca'])),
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
      existsSync: makeExists(new Set([orcaBin, pmsBin])),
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
  const appDirBin = '/tmp/.mount_LKLPM123/resources/bin/pms';
  assert.equal(
    resolveHostCli('/home/u/.config/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u', APPIMAGE: '/home/u/LKL-PMStudio.AppImage', APPDIR: '/tmp/.mount_LKLPM123' },
      existsSync: makeExists(new Set([appDirBin, '/opt/LKL-PMStudio/resources/bin/pms'])),
    }),
    appDirBin
  );

  const usrLibBin = '/usr/lib/lkl-pmstudio/resources/bin/pms-dev';
  assert.equal(
    resolveHostCli('/home/u/.config/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u' },
      existsSync: makeExists(new Set([usrLibBin])),
    }),
    usrLibBin
  );

  const localUserBin = '/home/u/.local/bin/pms';
  assert.equal(
    resolveHostCli('/home/u/.config/LKL-PMStudio/plugins/prototype-studio', {
      platform: 'linux',
      execPath: '/usr/bin/node',
      env: { HOME: '/home/u' },
      existsSync: makeExists(new Set([localUserBin])),
    }),
    localUserBin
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

test('workspace-resolver resolveOrcaBin: supports LKL-PMStudio/pms and Orca across macOS, Windows, and Linux', () => {
  // ORCA_CLI_COMMAND override
  assert.equal(
    resolveOrcaBin(
      { ORCA_CLI_COMMAND: '  /custom/pms  ' },
      { platform: 'linux', execPath: '/usr/bin/node' },
      () => false
    ),
    '/custom/pms'
  );

  // macOS LKL-PMStudio prefers pms over Orca
  const macPms = '/Applications/LKL-PMStudio.app/Contents/Resources/bin/pms';
  const macOrca = '/Applications/Orca.app/Contents/Resources/bin/orca';
  assert.equal(
    resolveOrcaBin(
      { HOME: '/Users/u' },
      { platform: 'darwin', execPath: '/Applications/LKL-PMStudio.app/Contents/MacOS/LKL-PMStudio' },
      makeExists(new Set([macPms, macOrca]))
    ),
    macPms
  );
  assert.equal(
    resolveOrcaBin(
      { HOME: '/Users/u' },
      { platform: 'darwin', execPath: '/Applications/Orca.app/Contents/MacOS/Orca' },
      makeExists(new Set([macPms, macOrca]))
    ),
    macOrca
  );

  // Windows LKL-PMStudio via resourcesPath & LOCALAPPDATA, plus fallback
  const winLocalPms = 'C:\\Users\\u\\AppData\\Local\\Programs\\LKL-PMStudio\\resources\\bin\\pms.cmd';
  assert.equal(
    resolveOrcaBin(
      { LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local' },
      { platform: 'win32', execPath: 'C:\\Program Files\\nodejs\\node.exe' },
      makeExists(new Set([winLocalPms])),
      'C:\\Users\\u\\AppData\\Roaming\\LKL-PMStudio\\plugins\\prototype-studio'
    ),
    winLocalPms
  );
  assert.equal(
    resolveOrcaBin(
      {},
      { platform: 'win32', execPath: 'C:\\Program Files\\nodejs\\node.exe', resourcesPath: 'C:\\Apps\\LKL-PMStudio\\resources' },
      () => false
    ),
    'pms.cmd'
  );
  assert.equal(
    resolveOrcaBin(
      {},
      { platform: 'win32', execPath: 'C:\\Program Files\\nodejs\\node.exe' },
      () => false
    ),
    'orca.cmd'
  );

  // Linux LKL-PMStudio via /opt & fallback, plus Orca fallback
  const linuxOptPms = '/opt/LKL-PMStudio/resources/bin/pms';
  assert.equal(
    resolveOrcaBin(
      { HOME: '/home/u' },
      { platform: 'linux', execPath: '/usr/bin/node' },
      makeExists(new Set([linuxOptPms])),
      '/home/u/.config/LKL-PMStudio/plugins/prototype-studio'
    ),
    linuxOptPms
  );
  assert.equal(
    resolveOrcaBin(
      { HOME: '/home/u' },
      { platform: 'linux', execPath: '/usr/bin/node' },
      () => false,
      '/repo/PMStudio/resources/plugins/seeds/lklbescooperation.prototype-studio'
    ),
    'pms'
  );
  assert.equal(
    resolveOrcaBin(
      { HOME: '/home/u' },
      { platform: 'linux', execPath: '/usr/bin/node' },
      () => false
    ),
    'orca-ide'
  );
});

test('resolveHostUserDataPath & buildHostCliEnv: pins ORCA_USER_DATA_PATH to LKL-PMStudio instead of Orca', () => {
  const macPmsData = '/Users/u/Library/Application Support/LKL-PMStudio';
  const gotMac = resolveHostUserDataPath(
    '/Users/u/Library/Application Support/LKL-PMStudio/plugins/lklbescooperation.prototype-studio',
    {
      platform: 'darwin',
      env: { HOME: '/Users/u' },
      orcaBin: '/Applications/LKL-PMStudio.app/Contents/Resources/bin/pms',
      existsSync: makeExists(new Set([macPmsData])),
    }
  );
  assert.equal(gotMac, macPmsData);

  const cliEnv = buildHostCliEnv({ PATH: '/usr/bin' }, gotMac);
  assert.equal(cliEnv.ORCA_USER_DATA_PATH, macPmsData);

  // Explicit ORCA_USER_DATA_PATH is preserved
  const preserved = buildHostCliEnv({ ORCA_USER_DATA_PATH: '/custom/profile' }, gotMac);
  assert.equal(preserved.ORCA_USER_DATA_PATH, '/custom/profile');

  // Windows & Linux LKL-PMStudio userData paths
  assert.equal(
    resolveHostUserDataPath('C:\\Users\\u\\AppData\\Roaming\\LKL-PMStudio\\plugins\\p', {
      platform: 'win32',
      env: { APPDATA: 'C:\\Users\\u\\AppData\\Roaming' },
    }),
    'C:\\Users\\u\\AppData\\Roaming\\LKL-PMStudio'
  );
  assert.equal(
    resolveHostUserDataPath('/home/u/.config/lkl-pmstudio/plugins/p', {
      platform: 'linux',
      env: { HOME: '/home/u' },
    }),
    '/home/u/.config/lkl-pmstudio'
  );
});
