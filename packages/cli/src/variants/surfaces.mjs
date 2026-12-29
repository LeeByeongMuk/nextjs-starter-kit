import { mcpFiles, mcpPackages } from './mcp.mjs';

const boardFiles = {
  admin: [
    'jest.config.mjs',
    'src/app/api/board.ts',
    'src/app/api/index.ts',
    'src/app/api/index.spec.tsx',
    'src/app/api/session.ts',
    'src/app/routes.tsx',
    'src/entities/board/index.ts',
    'src/entities/board/model/draft.ts',
    'src/entities/board/model/workspace.ts',
    'src/entities/board/model/workspace.spec.tsx',
    'src/views/page-builder/api/board.ts',
    'src/views/page-builder/index.ts',
    'src/views/page-builder/lib/editorData.ts',
    'src/views/page-builder/model/useWorkspace.ts',
    'src/views/page-builder/ui/BoardBlocks.tsx',
    'src/views/page-builder/ui/BoardEditor.spec.tsx',
    'src/views/page-builder/ui/BoardEditor.tsx',
    'src/views/page-builder/ui/PageBuilderView.spec.tsx',
    'src/views/page-builder/ui/PageBuilderView.tsx',
    'src/widgets/admin-navigation/ui/AdminNavigation.tsx',
    'src/widgets/admin-navigation/ui/ResetSamples.tsx',
    'vite.config.ts',
  ],
  next: [
    'src/app/board/Board.spec.tsx',
    'src/app/board/page.tsx',
    'src/views/board/index.ts',
    'src/views/board/ui/BoardContent.tsx',
    'src/views/board/ui/BoardView.tsx',
    'src/views/notices/ui/Notices.tsx',
  ],
  mobile: [
    'src/app/_layout.tsx',
    'src/app/board.tsx',
    'src/app/index.tsx',
    'src/entities/notice/index.ts',
    'src/entities/notice/model/useBoard.ts',
    'src/views/board/index.ts',
    'src/views/board/ui/BoardView.tsx',
    'src/views/home/ui/HomeView.tsx',
    'tests/board.spec.tsx',
    'tests/read-board.mjs',
  ],
};

/** 서버 스트림과 수신 설정을 함께 제공하는 독립 Next.js 파일. */
const liveFiles = [
  'src/app/api/live/route.spec.tsx',
  'src/app/api/live/route.ts',
  'src/app/live/Live.spec.tsx',
  'src/app/live/page.tsx',
  'src/views/live/api/stream.ts',
  'src/views/live/api/types.ts',
  'src/views/live/config/live.ts',
  'src/views/live/config/preferences.json',
  'src/views/live/index.ts',
  'src/views/live/model/form.spec.tsx',
  'src/views/live/model/form.ts',
  'src/views/live/model/useLiveNotices.ts',
  'src/views/live/model/usePreferencesForm.ts',
  'src/views/live/ui/LivePanel.tsx',
  'src/views/live/ui/LiveView.tsx',
  'src/views/live/ui/PreferencesForm.tsx',
];

const assistantFiles = [
  'src/app/assistant/draft/route.spec.tsx',
  'src/app/assistant/draft/route.ts',
  'src/app/assistant/page.tsx',
  'src/views/assistant/api/agent.spec.tsx',
  'src/views/assistant/api/agent.ts',
  'src/views/assistant/api/localDraft.ts',
  'src/views/assistant/api/mockAgent.ts',
  'src/views/assistant/api/types.ts',
  'src/views/assistant/index.ts',
  'src/views/assistant/model/form.ts',
  'src/views/assistant/model/storage.ts',
  'src/views/assistant/model/useAssistant.ts',
  'src/views/assistant/model/useDraftForm.ts',
  'src/views/assistant/ui/AssistantView.module.css',
  'src/views/assistant/ui/AssistantView.spec.tsx',
  'src/views/assistant/ui/AssistantView.tsx',
  'src/views/assistant/ui/DraftForm.tsx',
  'src/views/assistant/ui/DraftPreview.tsx',
];

const openuiFiles = [
  'src/app/openui/page.tsx',
  'src/views/openui/index.ts',
  'src/views/openui/lib/disableDevtools.ts',
  'src/views/openui/model/inputs.ts',
  'src/views/openui/model/useReplay.ts',
  'src/views/openui/ui/Boards.tsx',
  'src/views/openui/ui/OpenuiView.module.css',
  'src/views/openui/ui/OpenuiView.spec.tsx',
  'src/views/openui/ui/OpenuiView.tsx',
];

/** 필요한 SDK와 경로를 앱별로 고정한다. 템플릿에서 임의 경로를 가져오지 않는다. */
export function surfaces(template) {
  if (template === 'admin')
    return {
      builder: {
        files: boardFiles.admin,
        prefix: 'board/',
        packages: ['@puckeditor/core'],
        modules: ['BoardBlocks', 'BoardEditor', 'PageBuilderView'].map(
          name => 'src/views/page-builder/ui/' + name
        ),
      },
      mcp: { files: mcpFiles, prefix: '', dev: mcpPackages },
    };
  const mobile = template === 'mobile';
  const board = {
    prefix: 'board/',
    files: [...boardFiles[template], 'vendor/core/src/board.ts'],
    packages: [
      '@json-render/core',
      mobile ? '@json-render/react-native' : '@json-render/react',
    ],
    modules: mobile ? [] : ['src/views/board/ui/BoardContent'],
  };
  if (mobile) return { board };
  return {
    board,
    assistant: {
      prefix: 'assistant/',
      files: assistantFiles,
      packages: ['@ag-ui/client', '@ag-ui/core', '@ag-ui/encoder'],
    },
    openui: {
      prefix: 'openui/',
      files: openuiFiles,
      packages: ['@openuidev/react-lang'],
    },
    live: {
      prefix: 'live/',
      files: liveFiles,
      modules: [
        'src/views/live/ui/LivePanel',
        'src/views/live/ui/PreferencesForm',
      ],
    },
  };
}

export function surfacePath(path, options) {
  return options.style === 'scss'
    ? path.replace(/\.module\.css$/, '.module.scss')
    : path;
}

export function usesA2ui(options) {
  return !!(options.a2ui || options.assistant || options.openui);
}

export function needsEffects(template, options) {
  return (
    usesA2ui(options) && (template === 'admin' || options.bundler === 'webpack')
  );
}
