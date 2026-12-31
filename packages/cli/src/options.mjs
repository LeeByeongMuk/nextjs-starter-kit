export const templates = ['next', 'admin', 'mobile'];
export const templateLabels = {
  next: 'Next.js 웹 서비스',
  admin: 'React + Vite 관리자',
  mobile: 'React Native + Expo 모바일',
};
export const platformLabels = { ios: 'iOS', android: 'Android' };
export const deliveryLabels = {
  xcode: 'Xcode 직접 빌드 및 업로드',
  gradle: 'Gradle Android 로컬 빌드',
  fastlane: 'Fastlane 빌드와 스토어 전송',
  eas: 'Expo EAS',
};
export const easLabels = { local: 'Local', cloud: 'Cloud' };
export const bundlerLabels = { turbopack: 'Turbopack', webpack: 'Webpack' };
export const mobileStyles = {
  stylesheet: 'StyleSheet',
  nativewind: 'NativeWind',
  uniwind: 'Uniwind',
};

export const mobileUi = {
  kit: '기본 모바일 UI',
  paper: 'React Native Paper',
  reusables: 'React Native Reusables',
  none: '앱 내부 네이티브 컨트롤',
};

export function availableMobileUi(style) {
  if (style !== 'stylesheet') return mobileUi;
  return { kit: mobileUi.kit, paper: mobileUi.paper, none: mobileUi.none };
}

export const webStyles = {
  tailwind: 'Tailwind CSS',
  'css-modules': 'CSS Modules',
  scss: 'SCSS Modules',
};
export const webUi = {
  kit: '기본 공통 UI',
  shadcn: 'shadcn/ui',
  mui: 'Material UI',
  antd: 'Ant Design',
  base: 'Base UI',
  none: '앱 내부 HTML 컨트롤',
};

export function availableWebUi(style) {
  if (style === 'tailwind') return webUi;
  return { kit: webUi.kit, none: webUi.none };
}

/** 생성과 기능 추가, 프리셋에서 공통으로 사용하는 선택 기능이다. */
export const featureLabels = {
  a2ui: '로컬 게시글 검색과 이벤트 보기 (A2UI)',
  notices: '공개 공지 조회 (목록·상세, Admin API 필요)',
  board: '공지 홈 (json-render, 공지 목록·상세 포함)',
  assistant: 'AG-UI 작업 승인과 A2UI 미리보기',
  openui: 'OpenUI와 A2UI 화면 비교',
  live: '실시간 공지, 동적 폼, 기능 플래그',
  builder: '공지 홈 편집기 (Puck)',
  mcp: '공개 공지 조회 (MCP Apps)',
};
const features = {
  next: ['notices', 'board', 'a2ui', 'assistant', 'openui', 'live'],
  admin: ['a2ui', 'builder', 'mcp'],
  mobile: ['notices', 'board'],
};

/** 해당 앱에서 함께 선택할 수 있는 기능만 표시한다. */
export function availableFeatures(template) {
  return Object.fromEntries(
    features[template].map(key => [key, featureLabels[key]])
  );
}

export const usage = `사용법: frontend-kit create <경로> --template ${templates.join('|')}`;

const commonSwitches = ['install', 'no-install', 'dry-run'];
const switches = new Set([...commonSwitches, ...Object.keys(featureLabels)]);
const shared = ['template', ...commonSwitches];
const allowed = {
  next: ['bundler', 'style', 'ui'],
  admin: ['style', 'ui'],
  mobile: [
    'style',
    'ui',
    'platforms',
    'delivery',
    'eas',
    'display-name',
    'scheme',
    'bundle-id',
    'android-package',
  ],
};

export function help(launcher = 'frontend-kit create') {
  return `${usage.replace('frontend-kit create', launcher)}
터미널에서 ${launcher} 명령으로 단계별 설정을 시작합니다.
  --preset <파일.json>      저장한 설정으로 새 앱 생성
  --install / --no-install  생성한 폴더에서 npm ci 실행 / 생략 (기본)
  --dry-run                 설정과 환경만 확인
  --dry-run --json          create, add, adopt의 파일 변경 계획만 출력 (설치 불가)
  Next.js / Mobile
    --notices               ${featureLabels.notices}
    --board                 ${featureLabels.board} · --notices 자동 선택
  Next.js / Admin
    --style ${Object.keys(webStyles).join('|')}
    --ui ${Object.keys(webUi).join('|')} (모듈 스타일에서는 kit 또는 none)
    --a2ui                  ${featureLabels.a2ui}
  Next.js
    --bundler ${Object.keys(bundlerLabels).join('|')}
    --assistant             ${featureLabels.assistant}
    --openui                ${featureLabels.openui}
    --live                  ${featureLabels.live}
  Admin
    --builder               ${featureLabels.builder}
    --mcp                   ${featureLabels.mcp}
  Mobile
    --style ${Object.keys(mobileStyles).join('|')}
    --ui ${Object.keys(mobileUi).join('|')} (reusables는 nativewind 또는 uniwind)
    --display-name <앱 표시 이름> --scheme <URL 스킴>
    --platforms ios,android --bundle-id <iOS ID> --android-package <패키지명>
    --delivery ${Object.keys(deliveryLabels).join(',')} --eas local,cloud
여러 값은 쉼표로 구분합니다. 빌드나 배포는 생성 후 직접 실행합니다.

기존 독립 앱 관리
  frontend-kit doctor <경로> [--json]
  frontend-kit preset save <경로> <파일.json>
  frontend-kit add <경로> a2ui [--dry-run]
  frontend-kit add <경로> notices [--dry-run]
  frontend-kit add <경로> board,live,assistant,openui [--dry-run]
  frontend-kit add <경로> builder,mcp [--dry-run]
  frontend-kit add <경로> xcode,gradle,fastlane,eas [--eas local,cloud] [--dry-run]
  frontend-kit adopt <경로> --template next|admin|mobile [기존 생성 옵션] [--dry-run]
add는 선택한 기능만 추가합니다. 생성 기록이 없는 이전 앱은 원래 설정으로 adopt를 먼저 실행하세요.`;
}

function flags(args) {
  const input = {};
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i].slice(2);
    if (!args[i].startsWith('--') || !/^[a-z][a-z0-9-]*$/.test(key))
      throw new Error(usage);
    if (Object.hasOwn(input, key))
      throw new Error(`옵션이 중복되었습니다: --${key}`);
    if (switches.has(key)) input[key] = true;
    else {
      const value = args[++i];
      if (!value?.trim() || value.startsWith('--'))
        throw new Error(`--${key} 값이 필요합니다. ${usage}`);
      input[key] = value;
    }
  }
  return input;
}

function checkKeys(template, input) {
  if (!templates.includes(template))
    throw new Error(`지원하지 않는 템플릿입니다: ${template}`);
  const accepted = new Set([
    ...shared,
    ...allowed[template],
    ...features[template],
  ]);
  for (const key of Object.keys(input)) {
    if (!accepted.has(key))
      throw new Error(`${template}에서 지원하지 않는 옵션입니다: --${key}`);
  }
  if (input.install && input['no-install'])
    throw new Error('--install과 --no-install을 함께 쓸 수 없습니다.');
}

export function choice(key, input, labels, multiple = false) {
  const values = input.split(',');
  const choices = Object.keys(labels);
  if (
    (!multiple && values.length !== 1) ||
    new Set(values).size !== values.length ||
    values.some(value => !choices.includes(value))
  )
    throw new Error(
      `--${key}에 사용할 수 있는 값은 ${choices.join(', ')}입니다. 중복은 허용하지 않습니다.`
    );
  return multiple ? choices.filter(key => values.includes(key)) : values[0];
}

export function availableDelivery(platforms) {
  return Object.fromEntries(
    Object.entries(deliveryLabels).filter(
      ([key]) =>
        (key !== 'xcode' || platforms.includes('ios')) &&
        (key !== 'gradle' || platforms.includes('android'))
    )
  );
}

export function identifier(name) {
  return 'com.example.' + ('app' + name.replace(/[^a-z0-9]/g, '')).slice(0, 64);
}

const javaKeywords = new Set(
  `abstract assert boolean break byte case catch char class const continue
  default do double else enum extends final finally float for goto if implements
  import instanceof int interface long native new package private protected
  public return short static strictfp super switch synchronized this throw
  throws transient try void volatile while true false null`.split(/\s+/)
);

function validateMobile(input, platforms, delivery) {
  const bundleId = input['bundle-id'];
  const androidPackage = input['android-package'];
  if (input.eas && !delivery.includes('eas'))
    throw new Error('--eas는 --delivery eas와 함께 사용하세요.');
  if (
    (bundleId && !platforms.includes('ios')) ||
    (androidPackage && !platforms.includes('android'))
  )
    throw new Error('선택한 플랫폼의 식별자만 입력하세요.');
  if (
    bundleId &&
    (bundleId.length > 255 ||
      !/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(bundleId))
  )
    throw new Error(
      'iOS Bundle ID는 점으로 구분한 영문, 숫자, 하이픈만 사용하세요.'
    );
  if (
    androidPackage &&
    (androidPackage.length > 255 ||
      !/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/.test(
        androidPackage
      ))
  )
    throw new Error(
      'Android 패키지 이름은 영문자로 시작하는 두 개 이상의 구간을 점으로 연결하세요.'
    );
  if (androidPackage?.split('.').some(part => javaKeywords.has(part)))
    throw new Error('Android 패키지 이름에 Java 예약어를 사용할 수 없습니다.');
  if (input.scheme && !/^[a-z][a-z0-9+.-]*$/.test(input.scheme))
    throw new Error(
      'URL 스킴은 소문자로 시작하고 소문자, 숫자, +, . 또는 -만 사용하세요.'
    );
  const name = input['display-name'];
  if (name && (name !== name.trim() || /[\p{Cc}]/u.test(name)))
    throw new Error('앱 표시 이름에서 앞뒤 공백과 제어 문자를 제거하세요.');
}

function mobileOptions(input, name) {
  const style = choice('style', input.style ?? 'stylesheet', mobileStyles);
  if (style === 'stylesheet' && input.ui === 'reusables')
    throw new Error(
      'React Native Reusables는 --style nativewind 또는 uniwind와 함께 사용하세요.'
    );
  const ui = choice('ui', input.ui ?? 'kit', availableMobileUi(style));
  const platforms = choice(
    'platforms',
    input.platforms ?? 'ios,android',
    platformLabels,
    true
  );
  const delivery = input.delivery
    ? choice('delivery', input.delivery, availableDelivery(platforms), true)
    : [];
  validateMobile(input, platforms, delivery);
  return {
    style,
    ui,
    platforms,
    delivery,
    eas: delivery.includes('eas')
      ? choice('eas', input.eas ?? 'cloud', easLabels, true)
      : [],
    displayName: input['display-name'],
    scheme: input.scheme,
    bundleId:
      input['bundle-id'] ??
      (delivery.length && platforms.includes('ios')
        ? identifier(name)
        : undefined),
    androidPackage:
      input['android-package'] ??
      (delivery.length && platforms.includes('android')
        ? identifier(name)
        : undefined),
  };
}

/** 대화형 입력과 자동 실행 모두 동일한 조합 검사를 거친다. */
export function parseOptions(args, name) {
  const input = flags(args);
  const { template } = input;
  if (!template) throw new Error(usage);
  checkKeys(template, input);
  const options = { install: !!input.install, dryRun: !!input['dry-run'] };
  if (template === 'next')
    options.bundler = choice(
      'bundler',
      input.bundler ?? 'turbopack',
      bundlerLabels
    );
  if (template === 'mobile') Object.assign(options, mobileOptions(input, name));
  else {
    options.style = choice('style', input.style ?? 'tailwind', webStyles);
    const available = availableWebUi(options.style);
    if (Object.hasOwn(webUi, input.ui) && !Object.hasOwn(available, input.ui))
      throw new Error(
        `${webUi[input.ui]} 구성은 --style tailwind와 함께 사용하세요. ${webStyles[options.style]}에서는 --ui kit 또는 none을 선택할 수 있습니다.`
      );
    options.ui = choice('ui', input.ui ?? 'kit', available);
  }
  if (input.board) input.notices = true;
  for (const key of features[template]) {
    if (input[key] || key === 'a2ui') options[key] = !!input[key];
  }
  return { template, options };
}

export function summary({ template, name, target, options }) {
  const lines = [
    `${templateLabels[template]} · ${name}`,
    `생성 위치  ${target}`,
  ];
  const styles = template === 'mobile' ? mobileStyles : webStyles;
  const controls = template === 'mobile' ? mobileUi : webUi;
  lines.push(
    `스타일     ${styles[options.style]}`,
    `UI         ${controls[options.ui]}`
  );
  for (const key of features[template]) {
    if (options[key]) lines.push(`--${key.padEnd(10)}${featureLabels[key]}`);
  }
  if (options.bundler)
    lines.push(`빌드 도구  ${bundlerLabels[options.bundler]}`);
  if (template === 'mobile') {
    lines.push(
      `대상       ${options.platforms.map(key => platformLabels[key]).join(', ')}`
    );
    lines.push(`앱 이름    ${options.displayName ?? name}`);
    if (options.bundleId) lines.push(`Bundle ID  ${options.bundleId}`);
    if (options.androidPackage)
      lines.push(`패키지명   ${options.androidPackage}`);
    if (options.scheme) lines.push(`URL 스킴   ${options.scheme}`);
    lines.push(`빌드 설정  ${options.delivery.join(', ') || '추가 안 함'}`);
    if (options.eas.length) lines.push(`EAS        ${options.eas.join(', ')}`);
  }
  lines.push(`npm ci     ${options.install ? '설치' : '생략'}`);
  return lines.join('\n');
}
