import { mcpScripts } from './mcp.mjs';
import { surfacePath, surfaces } from './surfaces.mjs';

const guides = {
  board: [
    '## 공지 홈',
    '시작 화면에서 **공지 홈**을 열면 `/board`에서 배너와 공개 글을 함께 볼 수 있습니다. API를 설정하지 않으면 기본 구성을 미리 봅니다. 위의 공지 서버에 연결하면 `GET /api/board`에서 게시한 구성과 공개 목록을 함께 읽습니다. 관리자에서 게시한 다음 **새로고침**을 눌러 확인하세요.',
    '`vendor/core/src/board.ts`의 구성과 순서를 먼저 검증하고 등록된 블록과 내부 이동만 허용합니다.',
  ],
  builder: [
    '## 공지 홈 편집',
    '**공지 홈** 메뉴에서 블록을 추가하고 순서와 너비별 미리보기를 확인하세요. **임시 저장**한 내용은 게시 전까지 공개되지 않습니다. 이전 버전을 복원하면 초안으로 열리며 다시 게시해야 반영됩니다.',
    '기본 모드는 이 브라우저에만 저장합니다. 다른 앱에 공개하려면 API 모드로 실행하고 관리자로 로그인하세요. `/api/board`에서 게시본을 확인할 수 있습니다. 서버에 저장된 초안과 게시본은 서버 종료 시 사라집니다.',
    '세션이 만료됐다면 같은 탭에서 같은 관리자로 로그인하세요. 메모리에 남은 편집본을 복구합니다. 그 사이에 다른 곳에서 저장했다면 필요한 내용을 복사한 뒤 **최신 구성**으로 다시 시작하세요. 직접 로그아웃하거나 새로고침하면 편집본이 사라집니다.',
  ],
  mcp: [
    '## MCP Apps에서 공지 조회',
    '`npm run mcp:host`로 임시 API와 로컬 호스트를 시작하고 터미널의 주소를 여세요. [공개 공지 MCP 사용법](mcp/README.md)에 표준 입출력 연결과 검색·조회 도구의 입력을 정리했습니다. `npx playwright install chromium`으로 브라우저를 준비한 뒤 `npm run test:mcp`로 검사하세요.',
  ],
  assistant: [
    '## 공지 초안',
    '`/assistant`에서 **초안 작성**을 누르고 제목과 본문을 수정하세요. AG-UI 모의 실행과 A2UI 미리보기에는 키가 필요하지 않습니다. **승인하고 초안 저장**을 누르면 현재 탭에만 저장됩니다. 거절하거나 중단하면 보관하지 않으며 서버에 게시하지 않습니다.',
    '로컬 모델로도 시험할 수 있습니다. `ollama list`에서 `gemma3:4b` 또는 `qwen2.5:7b`를 확인하세요. 한 터미널에서 `OLLAMA_NO_CLOUD=1 OLLAMA_HOST=127.0.0.1:11435 ollama serve`를 실행하고 다른 터미널에서 아래 명령으로 앱을 여세요.',
    '```sh\nKIT_DRAFT_MODEL=gemma3:4b KIT_DRAFT_PORT=3100 KIT_OLLAMA_PORT=11435 npm run dev -- --hostname 127.0.0.1 --port 3100\n```',
    '`--hostname 127.0.0.1`은 빼지 마세요. 빼면 개발 서버가 같은 네트워크의 다른 기기에도 열려 초안 요청을 받을 수 있습니다. [개발용 초안 화면](http://127.0.0.1:3100/assistant)을 이 주소 그대로 열고 모델 이름이 표시되면 예시를 고르세요. 개발 서버는 내장 예시의 제목과 본문만 모델에 보냅니다. 편집과 승인은 브라우저에서 처리합니다. 실패하면 주소와 포트, 설치된 모델을 확인하세요. 기본 실행과 프로덕션 빌드는 모의 초안을 사용합니다.',
  ],
  openui: [
    '## OpenUI와 A2UI 비교',
    '`/openui`에서 같은 글 세 건의 입력 크기와 첫 글·전체 표시 시간을 확인하세요. 150ms마다 64바이트를 보내는 로컬 예제입니다. **오류 재현**으로 허용하지 않은 동작을 거부하는지 확인하세요.',
    '`package.json`의 `allowScripts`는 OpenUI의 설치 통계 전송을 차단합니다. 지정된 npm 버전으로 설치하고 이 설정을 유지하세요. SDK를 바꾸면 외부 개발자 도구의 자동 로드가 계속 차단되는지 확인하세요.',
  ],
  live: [
    '## 공지 알림',
    '`/live`에서 예시 공지 두 건을 5초 간격으로 받습니다. **받을 공지**에서 제목 조건을 저장하면 현재 탭에만 남습니다. `src/views/live/config/preferences.json`에서 필드와 검증 조건을 바꿀 수 있습니다.',
    '공개 서버에 연결하려면 `.env.local`에 `APP_API_URL=http://127.0.0.1:5173`을 넣고 서버를 다시 시작하세요. `/api/live`는 첫 페이지를 5초마다 확인해 변경된 목록을 보냅니다. 다시 연결하면 최신 목록으로 동기화합니다.',
    '`LIVE_NOTIFICATIONS=false`는 수신을, `LIVE_PREFERENCES=false`는 설정 폼을 끕니다. 생략하거나 `true`로 지정하면 켜지고 잘못된 값은 해당 기능만 차단합니다.',
  ],
};

function install(packages, registry, names = []) {
  for (const name of names) {
    const version = registry?.[name]?.['node_modules/' + name]?.version;
    if (!version)
      throw new Error(`선택 기능의 잠금 버전을 확인하세요. ${name}`);
    packages[name] = version;
  }
}

function addBoardExport(files) {
  const path = 'vendor/core/package.json';
  const core = JSON.parse(files.get(path));
  core.exports['./board'] = './src/board.ts';
  files.set(path, Buffer.from(JSON.stringify(core, null, 2) + '\n'));
}

function addMcpScripts(manifest) {
  Object.assign(manifest.scripts, mcpScripts);
  for (const key of ['prettier', 'prettier:fix'])
    manifest.scripts[key] = manifest.scripts[key].replace(' e2e ', ' e2e mcp ');
}

/** SDK가 필요한 기능에만 잠금 버전을 연결하고, 뒤의 변환에서 스타일·UI를 맞춘다. */
export function applySurfaces(
  { template, options, files, manifest, asset },
  registry
) {
  const info = [];
  for (const [key, spec] of Object.entries(surfaces(template))) {
    if (!options[key]) continue;
    for (const path of spec.files) {
      let bytes = asset(spec.prefix + path);
      if (!bytes.length)
        throw new Error(`선택 기능의 파일이 비어 있습니다. ${path}`);
      if (options.style === 'scss' && path.endsWith('.tsx'))
        bytes = Buffer.from(
          bytes.toString().replaceAll('.module.css', '.module.scss')
        );
      files.set(surfacePath(path, options), bytes);
    }
    install(manifest.dependencies, registry, spec.packages);
    install(manifest.devDependencies, registry, spec.dev);
    info.push(...guides[key]);
  }
  if (!info.length) return;
  if (options.board) addBoardExport(files);
  if (options.openui) manifest.allowScripts['@openuidev/lang-core'] = false;
  if (options.mcp) addMcpScripts(manifest);
  if (options.board && template === 'next') {
    const path = 'src/views/notices/ui/Notices.tsx';
    files.set(
      path,
      Buffer.from(
        files
          .get(path)
          .toString()
          .replace(/^  \{ href: '\/live', .*\n/m, '')
      )
    );
  }
  files.set(
    'README.md',
    Buffer.from(
      [files.get('README.md').toString().trimEnd(), ...info].join('\n\n') + '\n'
    )
  );
}
