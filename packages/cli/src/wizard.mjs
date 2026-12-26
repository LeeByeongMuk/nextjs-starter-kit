import { join } from 'node:path';

import { diagnostics } from './environment.mjs';
import {
  availableDelivery,
  availableMobileUi,
  availableWebUi,
  bundlerLabels,
  easLabels,
  identifier,
  mobileStyles,
  parseOptions,
  platformLabels,
  summary,
  templateLabels,
  webStyles,
} from './options.mjs';
import { expandPreset } from './preset.mjs';
import { Cancelled } from './terminal.mjs';

async function nonempty(ui, title, choices, initial) {
  for (;;) {
    const values = await ui.multi(title, choices, initial);
    if (values.length) return values;
    ui.write('한 개 이상 선택하세요.');
  }
}

async function identifyMobile(ui, args, name, platforms) {
  args.push('--display-name', await ui.text('앱 표시 이름', name));
  if (platforms.includes('ios'))
    args.push('--bundle-id', await ui.text('iOS Bundle ID', identifier(name)));
  if (platforms.includes('android'))
    args.push(
      '--android-package',
      await ui.text('Android 패키지명', identifier(name))
    );
  const scheme = /^[a-z]/.test(name) ? name : 'app-' + name;
  args.push('--scheme', await ui.text('URL 스킴', scheme.replaceAll('_', '-')));
}

async function configureMobile(ui, args, name) {
  const style = await ui.select('스타일', mobileStyles, 'stylesheet');
  args.push(
    '--style',
    style,
    '--ui',
    await ui.select('UI 구성', availableMobileUi(style), 'kit')
  );
  const platforms = await nonempty(ui, '지원 플랫폼', platformLabels, [
    'ios',
    'android',
  ]);
  args.push('--platforms', platforms.join(','));
  await identifyMobile(ui, args, name, platforms);
  const delivery = await ui.multi(
    '빌드·배포 설정 (선택 사항)',
    availableDelivery(platforms)
  );
  if (delivery.length) args.push('--delivery', delivery.join(','));
  if (delivery.includes('eas')) {
    const modes = await nonempty(ui, 'Expo EAS 실행 환경', easLabels, [
      'cloud',
    ]);
    args.push('--eas', modes.join(','));
  }
}

async function configure(ui, template, args, name) {
  if (template === 'next')
    args.push(
      '--bundler',
      await ui.select('빌드 도구', bundlerLabels, 'turbopack')
    );
  if (template === 'mobile') await configureMobile(ui, args, name);
  else {
    const style = await ui.select('스타일', webStyles, 'tailwind');
    args.push(
      '--style',
      style,
      '--ui',
      await ui.select('UI 구성', availableWebUi(style), 'kit')
    );
    const sample = await ui.select(
      'A2UI 게시글 검색 예제',
      { no: '제외', yes: '추가' },
      'no'
    );
    if (sample === 'yes') args.push('--a2ui');
  }
  if (template !== 'admin') {
    const notices = await ui.select(
      '공개 공지 목록과 상세 화면 (조회 시 Admin API 필요)',
      { no: '제외', yes: '추가' },
      'no'
    );
    if (notices === 'yes') args.push('--notices');
  }
}

/** 최종 확인 전에는 프로젝트 디렉터리를 만들지 않는다. */
export async function wizard(ui, parse, inspect = diagnostics) {
  ui.write('Frontend Kit · 새 프로젝트\nEsc 또는 Ctrl+C로 취소할 수 있습니다.');
  let name = 'my-service';
  let template = 'next';
  let mode = 'recommended';
  let parent = '..';
  let preset = '';
  for (;;) {
    name = await ui.text('프로젝트 이름', name);
    if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
      ui.write(
        '영문 소문자나 숫자로 시작하고 소문자, 숫자, 점, 밑줄, 하이픈으로 입력하세요.'
      );
      continue;
    }
    parent = await ui.text('생성할 상위 폴더', parent);
    template = await ui.select(
      '프로젝트 유형',
      { ...templateLabels, preset: '저장한 프리셋 불러오기' },
      template
    );
    const args = ['create', join(parent, name)];
    let project;
    try {
      if (template === 'preset') {
        preset = await ui.text('프리셋 JSON 파일 경로', preset);
        const flags = expandPreset(['--preset', preset]);
        const profile = parseOptions(flags, name);
        args.push(...flags);
        if (profile.template === 'mobile')
          await identifyMobile(ui, args, name, profile.options.platforms);
      } else {
        mode = await ui.select(
          '초기 설정',
          { recommended: '추천 설정으로 시작', custom: '직접 설정' },
          mode
        );
        args.push('--template', template);
        if (mode === 'custom') await configure(ui, template, args, name);
      }
      project = parse(args);
    } catch (error) {
      if (error instanceof Cancelled) throw error;
      ui.write(error.message);
      continue;
    }
    ui.write('\n필요한 개발 도구\n' + inspect(project).join('\n'));
    const install = await ui.select(
      '생성한 앱에서 npm ci를 실행할까요?',
      { yes: '설치', no: '나중에 설치' },
      'yes'
    );
    project.options.install = install === 'yes';
    ui.write('\n' + summary(project));
    const answer = await ui.select(
      '설정 확인',
      { create: '생성', back: '설정 수정', cancel: '취소' },
      'create'
    );
    if (answer === 'create') return project;
    if (answer === 'cancel') throw new Cancelled();
  }
}
