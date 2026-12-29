import { adaptAdminPortalTests, splitAdminUi } from './webui.mjs';

const dependencies = {
  antd: { antd: '6.7.5' },
  base: { '@base-ui/react': '1.10.0' },
};

function replace(files, path, from, to) {
  const source = files.get(path).toString();
  const next = source.replace(from, to);
  if (source === next) throw new Error(`UI 연결 위치를 확인하세요. ${path}`);
  files.set(path, Buffer.from(next));
}

function baseControl(files, name) {
  const path = `vendor/ui/src/${name}.tsx`;
  const tag = name.toLowerCase();
  replace(files, path, `<${tag}\n`, `<Base${name}\n`);
  replace(
    files,
    path,
    /^/,
    `'use client';\n\nimport { ${name} as Base${name} } from '@base-ui/react/${tag}';\n`
  );
}

function controlLiveInput(files) {
  const path = 'src/views/live/ui/PreferencesForm.tsx';
  replace(
    files,
    path,
    "import { FormProvider, useFormContext, useWatch } from 'react-hook-form';",
    `import {
  FormProvider,
  useController,
  useFormContext,
  useWatch,
} from 'react-hook-form';`
  );
  replace(
    files,
    path,
    '  const scope = useWatch',
    `  const { field: keyword } = useController<PreferencesInput, 'keyword'>({
    name: 'keyword',
    defaultValue: '',
  });
  const scope = useWatch`
  );
  replace(
    files,
    path,
    '...register(field.name),',
    "...(field.type === 'text' ? keyword : register(field.name)),"
  );
}

function controlledField(files, path, key) {
  const edit = (from, to) => replace(files, path, from, to);
  edit(
    "useFormContext } from 'react-hook-form';",
    "useController, useFormContext } from 'react-hook-form';"
  );
  if (key !== 'title') edit('register,', 'control,');
  const name = key ? `'${key}'` : 'name';
  const option = key ? `name: ${name}` : name;
  const hook = `  const { field: input } = useController({ control, ${option} });`;
  edit(/(= useFormContext<\w+>\(\);)/, `$1\n${hook}`);
  edit(`...register(${name})`, '...input');
}

function antProvider(files, template, manifest) {
  manifest.dependencies['@ant-design/cssinjs'] = '2.2.0';
  const entry =
    template === 'next'
      ? 'src/shared/ui/provider/index.tsx'
      : 'src/app/main.tsx';
  const edit = (from, to) => replace(files, entry, from, to);
  const config = `<ConfigProvider
        theme={{ token: { fontFamily: 'var(--font-sans)', motion: false } }}
        wave={{ disabled: true }}
      >`;
  if (template === 'next') {
    manifest.dependencies['@ant-design/nextjs-registry'] = '1.3.0';
    edit(
      'import { getQueryClient }',
      "import { AntdRegistry } from '@ant-design/nextjs-registry';\nimport { getQueryClient }"
    );
    edit(
      'import dynamic',
      "import { ConfigProvider } from 'antd';\nimport dynamic"
    );
    replace(
      files,
      '.agents/rules/code-style/form-patterns.md',
      "입력 컴포넌트는 `register('email')`만 호출한다.",
      "공통 `Input`에는 `useController({ name: 'email', control })`의 `field`를 전달해 `reset()`과 화면의 값을 동기화한다."
    );
    edit(
      /    <QueryClientProvider.*?    <\/QueryClientProvider>/s,
      children =>
        `    <AntdRegistry layer>\n      ${config}\n${children.replaceAll(/^/gm, '    ')}\n      </ConfigProvider>\n    </AntdRegistry>`
    );
  } else {
    edit(
      'import { StrictMode }',
      "import { StyleProvider } from '@ant-design/cssinjs';\nimport { ConfigProvider } from 'antd';\nimport { StrictMode }"
    );
    edit(
      '    <RouterProvider router={router} />',
      `    <StyleProvider layer>\n      ${config}\n        <RouterProvider router={router} />\n      </ConfigProvider>\n    </StyleProvider>`
    );
    const guide = '.agents/rules/code-style/form-patterns.md';
    replace(
      files,
      guide,
      /$/,
      '\n공통 `Input`은 `useController`의 `field`를 전달해 `reset()`과 화면의 값을 동기화한다.\n'
    );
  }
  const css = 'src/styles/globals.css';
  files.set(
    css,
    Buffer.from(
      `@layer theme, base, antd, components, utilities;\n${files.get(css)}`
    )
  );
}

function adaptDialogs(files, template) {
  replace(
    files,
    'vendor/ui/src/Toaster.tsx',
    "'--width': '28rem'",
    "'--width': '28rem', zIndex: 40"
  );
  replace(
    files,
    'jest.setup.ts',
    /\/\/ jsdom은 <dialog>.*?(?=(?:beforeAll|afterEach)\(\(\) => \{)/s,
    ''
  );
  if (template === 'next') {
    const conventions = '.agents/rules/code-style/code-conventions.md';
    replace(files, conventions, '네이티브 `<dialog>`', '공통 `Dialog`');
    replace(
      files,
      conventions,
      /열린 `<dialog>`.*/,
      '닫을 때는 호출한 버튼으로 초점이 복귀하는지 확인한다'
    );
    const guide = '.agents/rules/testing/unit-testing.md';
    replace(files, guide, ', `<dialog>` 보완', '');
    replace(
      files,
      guide,
      /jsdom은 `<dialog>`.*/,
      '열기 전에 버튼에 `focus()`를 호출하고 취소 버튼에 초점이 오는지 `waitFor`로 확인한다. 닫힌 뒤 원래 버튼에 초점이 복귀하는지 검증하고, 다시 열면 새 대화상자를 조회한다. Esc 닫기, 초점 가두기와 배경 비활성화는 실제 브라우저에서 확인한다.'
    );
    const path = 'src/app/Page.spec.tsx';
    replace(
      files,
      path,
      '    expect(cancel).toHaveFocus();',
      `    expect(dialog).toHaveAccessibleName('이름을 초기화할까요?');
    expect(dialog).toHaveAccessibleDescription(
      '입력한 서비스 이름을 기본값으로 되돌립니다.'
    );
    await waitFor(() => expect(cancel).toHaveFocus());`
    );
    replace(
      files,
      path,
      "    fireEvent.click(within(dialog).getByRole('button', { name: '초기화' }));",
      "    fireEvent.click(\n      within(screen.getByRole('alertdialog')).getByRole('button', {\n        name: '초기화',\n      })\n    );"
    );
  } else {
    replace(
      files,
      'src/shared/ui/data-list/ui/PageControls.tsx',
      'dialog[open]',
      '[aria-modal="true"]'
    );
    replace(
      files,
      'e2e/admin.e2e.ts',
      "  await button(page, '예제 초기화').click();",
      `  const opener = button(page, '예제 초기화');
  await opener.press('Enter');
  const confirmation = page.getByRole('alertdialog', {
    name: '예제를 초기화할까요?',
  });
  const cancel = confirmation.getByRole('button', { name: '취소' });
  const confirm = confirmation.getByRole('button', { name: '초기화' });
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await opener.click();`
    );
    const path = 'src/app/routes.spec.tsx';
    replace(
      files,
      path,
      '{ fireEvent, render, screen, within }',
      '{\n  fireEvent,\n  render,\n  screen,\n  waitFor,\n  within,\n}'
    );
    replace(
      files,
      path,
      "  expect(dialog.getByRole('button', { name: '취소' })).toHaveFocus();",
      "  await waitFor(() =>\n    expect(dialog.getByRole('button', { name: '취소' })).toHaveFocus()\n  );"
    );
    replace(
      files,
      path,
      "  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();",
      "  await waitFor(() =>\n    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()\n  );"
    );
  }
}

/** 독립 웹 앱의 공개 UI 인터페이스를 유지하며 선택한 구현을 연결한다. */
export function applyExtended({ template, options, files, manifest, asset }) {
  const { ui } = options;
  if (!['next', 'admin'].includes(template) || !Object.hasOwn(dependencies, ui))
    return;
  const read = name => asset(`extended/${ui}/${name}`);
  const vendorPath = 'vendor/ui/package.json';
  const vendor = JSON.parse(files.get(vendorPath));
  Object.assign(vendor.dependencies, dependencies[ui]);
  Object.assign(manifest.dependencies, dependencies[ui]);
  files.set(vendorPath, Buffer.from(`${JSON.stringify(vendor, null, 2)}\n`));
  files.set('vendor/ui/src/Dialog.tsx', read('Dialog.tsx'));
  if (ui === 'antd')
    files.set('vendor/ui/src/Dialog.spec.tsx', read('Dialog.spec.tsx'));
  if (ui === 'base') {
    baseControl(files, 'Button');
    baseControl(files, 'Input');
    if (template === 'admin') {
      adaptAdminPortalTests(files);
      replace(
        files,
        'e2e/admin.e2e.ts',
        "    .getByRole('button', { name: '로그아웃' })\n    .click();",
        "$&\n  await expect(page.getByRole('alertdialog')).toHaveCount(0);"
      );
    }
  } else {
    files.set('vendor/ui/src/Button.tsx', read('Button.tsx'));
    files.set('vendor/ui/src/Input.tsx', read('Input.tsx'));
    antProvider(files, template, manifest);
    if (template === 'next') {
      if (options.live) controlLiveInput(files);
      controlledField(files, 'src/views/home/ui/ProjectNameForm.tsx', 'name');
    } else {
      controlledField(files, 'src/features/member-edit/ui/MemberForm.tsx');
      controlledField(files, 'src/features/post-edit/ui/PostForm.tsx', 'title');
      controlledField(
        files,
        'src/features/session-access/ui/SignInForm.tsx',
        'password'
      );
      controlledField(
        files,
        'src/shared/ui/data-list/ui/ListSearchForm.tsx',
        'q'
      );
    }
  }
  files.set(
    'vendor/ui/src/Controls.spec.tsx',
    Buffer.from(
      asset('webui/Controls.spec.tsx')
        .toString()
        .replace(
          'expect(input).toHaveFocus();',
          'await waitFor(() => expect(input).toHaveFocus());'
        )
    )
  );
  if (template === 'admin') splitAdminUi(files, ui);
  adaptDialogs(files, template);
  const name = ui === 'antd' ? 'Ant Design' : 'Base UI';
  replace(
    files,
    'AGENTS.md',
    /^- /m,
    `- ${name} 기반 버튼·입력·대화상자는 \`@frontend-kit/ui\`의 공개 API를 사용합니다.\n- `
  );
  replace(
    files,
    '.agents/rules/infra/library-decisions.md',
    /\n$/,
    `\n\n## ${name}\n\n버튼·입력·대화상자는 ${name}을 사용한다. 앱에서는 \`@frontend-kit/ui\`를 통해 접근하고 공통 색상과 초점 동작을 유지한다. 설치 구성과 수정 경로는 [README](../../../README.md)를 참고한다.\n`
  );
  for (const [path, file] of [
    ['README.md', 'usage.md'],
    ['.agents/rules/code-style/styling.md', 'styling.md'],
  ])
    files.set(
      path,
      Buffer.from(`${files.get(path).toString().trimEnd()}\n\n${read(file)}`)
    );
  if (ui === 'antd') {
    const provider =
      template === 'next'
        ? 'Next.js App Router의 초기 HTML에 스타일을 넣기 위해 `src/shared/ui/provider/index.tsx`에서 [AntdRegistry](https://ant.design/docs/react/use-with-next/)로 감쌉니다.'
        : '`src/app/main.tsx`에서 `StyleProvider`가 라우터를 감쌉니다.';
    replace(
      files,
      'README.md',
      /$/,
      `\n${provider} \`src/styles/globals.css\`의 레이어 순서를 유지하면 Tailwind 유틸리티로 라이브러리 기본 스타일을 조정할 수 있습니다.\n`
    );
  }
}
