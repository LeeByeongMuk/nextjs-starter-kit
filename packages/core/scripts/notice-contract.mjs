import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { format, resolveConfig } from 'prettier';
import ts from 'typescript';
import { z } from 'zod';

import { BoardFeedSchema } from '../src/board.ts';
import {
  NOTICE_PAGE_SIZE,
  NoticeIdSchema,
  NoticeListSchema,
  NoticePageSchema,
  NoticeSchema,
} from '../src/notices.ts';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, '../../docs/contracts');
const check = process.argv.includes('--check');

function schema(source) {
  const { $schema: _dialect, ...definition } = z.toJSONSchema(source, {
    target: 'draft-2020-12',
  });
  return definition;
}

function response(description, source) {
  return {
    description,
    content: { 'application/json': { schema: schema(source) } },
  };
}

const errors = {
  400: { description: '지원하지 않는 요청 형식' },
  403: { description: '허용하지 않는 요청 출처' },
};

const document = {
  openapi: '3.1.1',
  info: { title: '공개 공지 API', version: '1.1.0' },
  paths: {
    '/api/board': {
      get: {
        operationId: 'getBoard',
        summary: '게시된 공지 홈과 공개 목록 첫 페이지 조회',
        description:
          '구성 요소 id는 화면 안에서 고유합니다. 구성에는 외부 링크와 실행 명령을 넣지 않습니다.',
        responses: { 200: response('공지 홈', BoardFeedSchema), ...errors },
      },
    },
    '/api/notices': {
      get: {
        operationId: 'listNotices',
        summary: '최근 수정한 공지부터 조회',
        description: `게시 중인 공지만 최대 ${NOTICE_PAGE_SIZE}건씩 반환합니다. 마지막 페이지를 초과하면 마지막 페이지를 반환하며, 빈 목록은 1페이지입니다.`,
        parameters: [
          {
            in: 'query',
            name: 'page',
            schema: { ...schema(NoticePageSchema), default: 1 },
          },
        ],
        responses: { 200: response('공지 목록', NoticeListSchema), ...errors },
      },
    },
    '/api/notices/{id}': {
      get: {
        operationId: 'getNotice',
        summary: '공개 공지 한 건 조회',
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: schema(NoticeIdSchema),
          },
        ],
        responses: {
          200: response('공지 상세', NoticeSchema),
          ...errors,
          404: { description: '공개 공지를 찾을 수 없음' },
        },
      },
    },
  },
};

function declarations(module, typeName) {
  const file = join(root, 'src', module);
  const program = ts.createProgram([file], {
    strict: true,
    skipLibCheck: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ESNext,
    types: [],
  });
  const source = program.getSourceFile(file);
  if (!source || ts.getPreEmitDiagnostics(program, source).length)
    throw new Error('공지 스키마의 타입 오류를 먼저 확인하세요.');
  const checker = program.getTypeChecker();
  const types = source.statements
    .filter(
      statement =>
        ts.isTypeAliasDeclaration(statement) &&
        (!typeName || typeName === statement.name.text) &&
        statement.modifiers?.some(
          mod => mod.kind === ts.SyntaxKind.ExportKeyword
        )
    )
    .map(statement => {
      const type = checker.getTypeAtLocation(statement);
      const text = checker.typeToString(
        type,
        undefined,
        ts.TypeFormatFlags.InTypeAlias | ts.TypeFormatFlags.NoTruncation
      );
      if (!text.startsWith('{'))
        throw new Error(
          `${statement.name.text} 타입을 독립적으로 생성할 수 없습니다.`
        );
      return `export type ${statement.name.text} = ${text};`;
    })
    .join('\n\n');
  if (!types) throw new Error(`${module}에서 공개 타입을 찾지 못했습니다.`);
  return types;
}

if (!check) mkdirSync(output, { recursive: true });
const files = {
  'notices.openapi.json': JSON.stringify(document),
  'notices.d.ts': [
    declarations('notices.ts'),
    declarations('board.ts', 'BoardFeed'),
  ].join('\n\n'),
};
for (const [name, source] of Object.entries(files)) {
  const filepath = join(output, name);
  const result = await format(source, {
    ...(await resolveConfig(root + '/package.json')),
    filepath,
  });
  if (check) {
    if (readFileSync(filepath, 'utf8') !== result)
      throw new Error(
        `${name}이 현재 계약과 다릅니다. npm run generate:notices를 실행하세요.`
      );
  } else writeFileSync(filepath, result);
  process.stdout.write(`${check ? '확인' : '생성'}  docs/contracts/${name}\n`);
}
