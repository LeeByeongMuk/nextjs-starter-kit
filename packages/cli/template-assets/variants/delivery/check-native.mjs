import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const platform = process.argv[2];
const { AndroidConfig, IOSConfig } = createRequire(import.meta.url)(
  'expo/config-plugins'
);

// Expo SDK 58은 비대화형 모드에서 --no-clean이어도 불완전한 프로젝트를 지운다.
try {
  if (platform === 'ios') {
    IOSConfig.Paths.getAllXcodeProjectPaths(root);
    IOSConfig.Paths.getAllPBXProjectPaths(root);
  } else {
    const paths = AndroidConfig.Paths;
    await Promise.all([
      paths.getAppBuildGradleAsync(root),
      paths.getProjectBuildGradleAsync(root),
      paths.getAndroidManifestAsync(root),
      paths.getMainApplicationAsync(root),
    ]);
  }
} catch {
  process.stderr.write(
    `기존 ${platform} 프로젝트를 확인하고 백업하세요. 네이티브 파일 생성을 중단했습니다.\n`
  );
  process.exitCode = 1;
}
