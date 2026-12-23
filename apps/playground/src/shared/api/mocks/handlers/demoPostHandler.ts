import { getHandlerURI } from '@shared/lib/url';
import { http, HttpResponse } from 'msw/http';
import { parseFragment } from 'parse5';
import { z } from 'zod';

import examples from '../data/demoPosts.json';

const pageSize = 3;
const postLimit = 30;
const author = { id: 1, name: '데모 작성자' };
const PostTypeSchema = z.enum(['notice', 'faq', 'free']);
const PostInputSchema = z.object({
  title: z.string().regex(/\S/),
  type: PostTypeSchema.or(z.literal(''))
    .nullish()
    .transform(type => type || null),
  contents: z.string().regex(/\S/),
  is_open: z.boolean(),
});

interface DemoPost extends z.infer<typeof PostInputSchema> {
  id: number;
  created_at: string;
}

const failure = (status: number) =>
  HttpResponse.json({ ok: false }, { status });

function getSearchText(html: string) {
  const stack = parseFragment(html).childNodes.reverse();
  const text: string[] = [];
  while (stack.length) {
    const node = stack.pop();
    if (!node) break;
    if ('value' in node) {
      text.push(node.value);
    } else if (
      'tagName' in node &&
      !['script', 'style'].includes(node.tagName)
    ) {
      if (node.tagName === 'br') text.push(' ');
      for (let i = node.childNodes.length - 1; i >= 0; i--) {
        stack.push(node.childNodes[i]);
      }
    }
  }
  return text.join('').toLowerCase();
}

function listPosts(
  posts: DemoPost[],
  request: Request,
  includePrivate: boolean
) {
  const { searchParams } = new URL(request.url);
  const requestedPage = Number(searchParams.get('page'));
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  const type = PostTypeSchema.safeParse(searchParams.get('type')).data;
  const q = searchParams.get('q')?.trim().toLowerCase() ?? '';
  const matches = posts.filter(
    post =>
      (includePrivate || post.is_open) &&
      (!type || post.type === type) &&
      (!q ||
        post.title.toLowerCase().includes(q) ||
        getSearchText(post.contents).includes(q))
  );
  const start = (page - 1) * pageSize;
  return HttpResponse.json({
    data: matches
      .slice(start, start + pageSize)
      .map(({ id, type, title, created_at }) => ({
        id,
        type,
        title,
        created_at,
        user: author,
      })),
    meta: {
      current_page: page,
      last_page: Math.ceil(matches.length / pageSize),
      total: matches.length,
    },
  });
}

/** 실행마다 토큰을 발급하는 데모에서만 게시글을 변경한다. */
export function createDemoPostHandlers(accessToken?: string) {
  const writable = accessToken !== undefined;
  const signedIn = (request: Request) => {
    const token = request.headers.get('Authorization');
    return writable ? token === accessToken : !!token;
  };
  const posts: DemoPost[] = examples.map(({ body, type, ...fields }) => ({
    ...fields,
    type: PostTypeSchema.parse(type),
    contents: `<p>${body}</p>`,
    is_open: true,
  }));
  const findPost = (id: unknown) => posts.find(post => String(post.id) === id);
  const reads = [
    http.get(getHandlerURI('/api/posts'), ({ request }) =>
      listPosts(posts, request, signedIn(request))
    ),
    http.get(getHandlerURI('/api/posts/:id'), ({ params, request }) => {
      const post = findPost(params.id);
      const isEditable = signedIn(request);
      if (!post || (!post.is_open && !isEditable)) return failure(404);
      return HttpResponse.json({
        data: { ...post, user_name: author.name, is_editable: isEditable },
      });
    }),
    http.get(getHandlerURI('/api/posts/:id/edit'), ({ params, request }) => {
      if (writable && !signedIn(request)) return failure(401);
      const post = findPost(params.id);
      return post ? HttpResponse.json({ data: post }) : failure(404);
    }),
  ];
  if (!writable) return reads;

  let nextId = Math.max(...posts.map(post => post.id)) + 1;
  async function save(request: Request, id?: string) {
    if (!signedIn(request)) return failure(401);
    const contentType = request.headers.get('Content-Type')?.split(';')[0];
    if (contentType?.trim().toLowerCase() !== 'application/json')
      return failure(415);
    const input = PostInputSchema.safeParse(
      await request.json().catch(() => null)
    );
    if (!input.success) return failure(400);

    if (id !== undefined) {
      const post = findPost(id);
      if (!post) return failure(404);
      Object.assign(post, input.data);
      return HttpResponse.json({ data: { id: post.id } });
    }

    if (posts.length >= postLimit) return failure(409);
    const post = {
      ...input.data,
      id: nextId++,
      created_at: new Date().toISOString(),
    };
    posts.unshift(post);
    return HttpResponse.json({ data: { id: post.id } }, { status: 201 });
  }

  return [
    ...reads,
    http.post(getHandlerURI('/api/posts'), ({ request }) => save(request)),
    http.put(getHandlerURI('/api/posts/:id'), ({ params, request }) =>
      save(request, String(params.id))
    ),
    http.delete(getHandlerURI('/api/posts/:id'), ({ params, request }) => {
      if (!signedIn(request)) return failure(401);
      const post = findPost(params.id);
      if (!post) return failure(404);
      posts.splice(posts.indexOf(post), 1);
      return HttpResponse.json({ ok: true });
    }),
  ];
}
