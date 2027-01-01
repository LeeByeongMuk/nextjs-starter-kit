import { spawnSync } from 'node:child_process';
import {
  accessSync,
  constants,
  readdirSync,
  realpathSync,
  statSync,
} from 'node:fs';
import {
  basename,
  delimiter,
  dirname,
  isAbsolute,
  join,
  relative,
  sep,
} from 'node:path';

function accessible(path, mode = constants.X_OK) {
  try {
    if (!statSync(path).isFile()) return false;
    accessSync(path, mode);
    return true;
  } catch {
    return false;
  }
}

function location(path) {
  try {
    if (!path || !isAbsolute(path)) return;
    const real = realpathSync.native(path);
    return { real, stat: statSync(real, { bigint: true }) };
  } catch {
    return;
  }
}

function sameFile(a, b) {
  return b && a.stat.dev === b.stat.dev && a.stat.ino === b.stat.ino;
}

function installed(root, group, file, prefix = '', mode = constants.X_OK) {
  const folder = join(root, group);
  try {
    return readdirSync(folder).some(
      version =>
        version.startsWith(prefix) &&
        accessible(join(folder, version, file), mode)
    );
  } catch {
    return false;
  }
}

/** SDK Manager의 플랫폼, 빌드 도구와 NDK를 실행하지 않고 검사한다. */
export function sdkStatus(env) {
  const { ANDROID_HOME: home, ANDROID_SDK_ROOT: fallback } = env;
  const sdk = location(home || fallback);
  if (!sdk?.stat.isDirectory())
    return 'Android Studio의 SDK Manager에서 SDK를 설치하고 ANDROID_HOME에 SDK 경로를 설정하세요.';
  if (home && fallback) {
    const other = location(fallback);
    if (!other?.stat.isDirectory())
      return 'ANDROID_SDK_ROOT의 폴더를 확인하거나 설정을 해제하세요.';
    if (!sameFile(sdk, other))
      return 'ANDROID_HOME과 ANDROID_SDK_ROOT가 다른 SDK를 가리킵니다. 같은 경로로 맞추거나 ANDROID_SDK_ROOT를 해제하세요.';
  }

  const root = sdk.real;
  const windows = process.platform === 'win32';
  const aapt = windows ? 'aapt2.exe' : 'aapt2';
  const ndk = windows ? 'ndk-build.cmd' : 'ndk-build';
  const missing = [];
  if (!installed(root, 'platforms', 'android.jar', 'android-', constants.R_OK))
    missing.push('SDK Platform (android.jar)');
  if (!installed(root, 'build-tools', aapt))
    missing.push(`Build-Tools (${aapt})`);
  if (
    !installed(root, 'ndk', ndk) &&
    !accessible(join(root, 'ndk-bundle', ndk))
  )
    missing.push(`NDK (${ndk})`);
  return missing.length
    ? `SDK Manager에서 ${missing.join(', ')} 설치와 파일 권한을 확인하세요.`
    : true;
}

function projectPath(path, target) {
  if (path.split(sep).includes('node_modules')) return true;
  return [process.cwd(), target].some(root => {
    if (!root) return false;
    const part = relative(root, path);
    return !isAbsolute(part) && part !== '..' && !part.startsWith('..' + sep);
  });
}

/** PATH의 두 도구와 JAVA_HOME을 먼저 대조한 뒤 버전 명령만 실행한다. */
export function jdkStatus(env, target) {
  const directories = (env.PATH ?? '').split(delimiter);
  const tools = [];
  for (const name of ['java', 'javac']) {
    const file = process.platform === 'win32' ? name + '.exe' : name;
    const path = directories
      .map(dir => join(dir, file))
      .find(path => accessible(path));
    const binary = location(path);
    if (!binary?.stat.isFile())
      return `${name}의 PATH와 실행 권한을 확인하고 JAVA_HOME에 JDK 경로를 설정하세요.`;
    if (projectPath(path, target) || projectPath(binary.real, target))
      return '프로젝트 외부에 설치한 JDK를 JAVA_HOME과 PATH에 설정하세요.';
    if (
      process.platform === 'darwin' &&
      sameFile(binary, location('/usr/bin/' + name))
    )
      return 'macOS 기본 실행 파일입니다. JDK를 설치하고 JAVA_HOME과 PATH를 설정하세요.';
    if (
      env.JAVA_HOME &&
      !sameFile(binary, location(join(env.JAVA_HOME, 'bin', file)))
    )
      return 'JAVA_HOME과 PATH가 같은 JDK를 가리키도록 설정하세요.';
    tools.push({ name, file, ...binary });
  }

  const bin = dirname(tools[0].real);
  if (
    basename(bin).toLowerCase() !== 'bin' ||
    sameFile(tools[0], tools[1]) ||
    tools.some(({ real, file }) => relative(bin, real).toLowerCase() !== file)
  )
    return 'java와 javac가 같은 JDK의 bin 폴더를 가리키도록 JAVA_HOME과 PATH를 설정하세요.';

  for (const { name, real } of tools) {
    // 프로젝트의 현재 폴더나 JAVA_TOOL_OPTIONS 등으로 추가 코드를 로드하지 않는다.
    const result = spawnSync(real, ['-version'], {
      cwd: bin,
      env: { SystemRoot: env.SystemRoot },
      stdio: 'ignore',
      windowsHide: true,
      timeout: 2500,
      killSignal: 'SIGKILL',
    });
    if (result.error?.code === 'ETIMEDOUT')
      return `${name} -version 시간 초과. JDK가 정상적으로 실행되는지 확인하세요.`;
    if (result.error || result.status !== 0)
      return `${name} -version 실행 실패. JDK 설치와 실행 권한을 확인하세요.`;
  }
  return true;
}
