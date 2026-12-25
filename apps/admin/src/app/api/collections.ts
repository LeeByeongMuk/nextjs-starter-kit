import { randomUUID } from 'node:crypto';

import {
  type Member,
  roleLabels,
  sampleMembers,
  statusLabels as memberStatus,
} from '@entities/member';
import {
  categoryLabels,
  type Post,
  samplePosts,
  statusLabels as postStatus,
} from '@entities/post';
import { PAGE_SIZE } from '@shared/config/pagination';

import { ApiError } from './http';
import {
  CreateMemberReqSchema,
  CreatePostReqSchema,
  DeletePostReqSchema,
  MembersReqSchema,
  parse,
  PostsReqSchema,
  UpdateMemberReqSchema,
  UpdatePostReqSchema,
} from './types';

const collator = new Intl.Collator('ko', {
  numeric: true,
  sensitivity: 'base',
});

function paginate<T>(
  rows: T[],
  revision: string,
  query: { page: number; sort?: string },
  columns: Record<string, (row: T) => string>
) {
  if (query.sort !== undefined) {
    const descending = query.sort.startsWith('-');
    const key = descending ? query.sort.slice(1) : query.sort;
    if (!Object.hasOwn(columns, key)) throw new ApiError(400, 'invalid');
    const value = columns[key];
    rows.sort(
      (a, b) => collator.compare(value(a), value(b)) * (descending ? -1 : 1)
    );
  }
  const total = rows.length;
  const page = Math.min(query.page, Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const offset = (page - 1) * PAGE_SIZE;
  return {
    items: rows.slice(offset, offset + PAGE_SIZE),
    total,
    page,
    revision,
  };
}

function createTable<T extends { id: string }>(seed: T[]) {
  const rows = seed.map(row => ({ ...row, version: randomUUID() }));
  const creations = new Map<string, { id: string; version: string }>();
  let revision = randomUUID();

  function get(id: string) {
    const row = rows.find(item => item.id === id);
    if (!row) throw new ApiError(404, 'missing');
    return row;
  }

  function current(id: string, version: string) {
    const row = get(id);
    if (row.version !== version) throw new ApiError(409, 'stale');
    return row;
  }

  function replay(requestId: string | undefined, fields: Partial<T>) {
    const receipt = requestId && creations.get(requestId);
    if (!receipt) return;
    const saved = current(receipt.id, receipt.version);
    for (const key in fields) {
      if (Object.hasOwn(fields, key) && fields[key] !== saved[key])
        throw new ApiError(409, 'stale');
    }
    return saved;
  }

  function save(data: T, previous?: (typeof rows)[number], requestId?: string) {
    const next = { ...data, version: randomUUID() };
    if (previous) rows[rows.indexOf(previous)] = next;
    else {
      rows.unshift(next);
      if (requestId)
        creations.set(requestId, { id: next.id, version: next.version });
    }
    revision = randomUUID();
    return next;
  }

  function remove(id: string, version: string) {
    const row = current(id, version);
    rows.splice(rows.indexOf(row), 1);
    revision = randomUUID();
    return { id };
  }

  return {
    rows,
    get,
    current,
    replay,
    save,
    remove,
    get revision() {
      return revision;
    },
  };
}

/** 버전 확인부터 변경까지 동기적으로 처리해 병행 요청의 덮어쓰기를 막는다. */
export function createCollections() {
  const members = createTable(sampleMembers);
  const posts = createTable(samplePosts);
  let nextMemberId =
    Math.max(0, ...members.rows.map(member => Number(member.id))) + 1;

  function listMembers(params: unknown) {
    const query = parse(MembersReqSchema, params);
    const term = query.q.trim().toLowerCase();
    const rows = members.rows.filter(
      member =>
        (!query.role || query.role === member.role) &&
        (!query.status || query.status === member.status) &&
        `${member.name} ${member.email}`.toLowerCase().includes(term)
    );
    return paginate(rows, members.revision, query, {
      name: member => member.name,
      role: member => roleLabels[member.role],
      status: member => memberStatus[member.status],
      joinedAt: member => member.joinedAt,
    });
  }

  function listPosts(params: unknown) {
    const query = parse(PostsReqSchema, params);
    const term = query.q.trim().toLowerCase();
    const rows = posts.rows.filter(
      post =>
        (!query.category || query.category === post.category) &&
        (!query.status || query.status === post.status) &&
        [post.title, post.body, post.author]
          .join(' ')
          .toLowerCase()
          .includes(term)
    );
    return paginate(rows, posts.revision, query, {
      title: post => post.title,
      category: post => categoryLabels[post.category],
      author: post => post.author,
      status: post => postStatus[post.status],
      updatedAt: post => post.updatedAt,
    });
  }

  function saveMember(body: unknown, id?: string) {
    const { version, requestId, ...fields } = id
      ? { ...parse(UpdateMemberReqSchema, body), requestId: undefined }
      : { ...parse(CreateMemberReqSchema, body), version: undefined };
    const saved = members.replay(requestId, fields);
    if (saved) return saved;
    const previous = id && version ? members.current(id, version) : undefined;
    if (
      members.rows.some(
        member =>
          member.id !== id &&
          member.email.toLowerCase() === fields.email.toLowerCase()
      )
    ) {
      throw new ApiError(409, 'duplicate');
    }
    const member: Member = {
      ...fields,
      id: previous?.id ?? String(nextMemberId++),
      joinedAt:
        previous?.joinedAt ??
        new Intl.DateTimeFormat('sv-SE').format(new Date()),
    };
    return members.save(member, previous, requestId);
  }

  function savePost(body: unknown, id?: string) {
    const { version, requestId, ...fields } = id
      ? { ...parse(UpdatePostReqSchema, body), requestId: undefined }
      : { ...parse(CreatePostReqSchema, body), version: undefined };
    const saved = posts.replay(requestId, fields);
    if (saved) return saved;
    const previous = id && version ? posts.current(id, version) : undefined;
    const post: Post = {
      ...fields,
      id: previous?.id ?? randomUUID(),
      author: previous?.author ?? '운영팀',
      updatedAt: new Date().toISOString(),
    };
    return posts.save(post, previous, requestId);
  }

  return {
    members: { list: listMembers, get: members.get, save: saveMember },
    posts: {
      list: listPosts,
      get: posts.get,
      save: savePost,
      remove: (id: string, body: unknown) =>
        posts.remove(id, parse(DeletePostReqSchema, body).version),
    },
  };
}
