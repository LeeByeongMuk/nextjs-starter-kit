import { getHandlerURI } from '@shared/lib/url';
import { http, HttpResponse } from 'msw/http';

import posts from '../data/demoPosts.json';

const pageSize = 3;
const author = { id: 1, name: '데모 작성자' };

function getPost(id: unknown) {
  const post = posts.find(post => String(post.id) === id);
  if (!post) return;

  const { body, ...fields } = post;
  return { ...fields, contents: `<p>${body}</p>` };
}

/** 개발 서버의 게시글 목록, 상세, 수정 폼은 같은 예제 글을 사용한다. */
export const demoPostHandler = [
  http.get(getHandlerURI('/api/posts'), ({ request }) => {
    const { searchParams } = new URL(request.url);
    const requestedPage = Number(searchParams.get('page'));
    const page =
      Number.isSafeInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;
    const type = searchParams.get('type');
    const hasType = posts.some(post => post.type === type);
    const q = searchParams.get('q')?.trim().toLowerCase() ?? '';
    const matches = posts.filter(
      post =>
        (!hasType || post.type === type) &&
        (post.title.toLowerCase().includes(q) ||
          post.body.toLowerCase().includes(q))
    );
    const start = (page - 1) * pageSize;
    return HttpResponse.json({
      data: matches
        .slice(start, start + pageSize)
        .map(({ body: _body, ...post }) => ({ ...post, user: author })),
      meta: {
        current_page: page,
        last_page: Math.ceil(matches.length / pageSize),
        total: matches.length,
      },
    });
  }),
  http.get(getHandlerURI('/api/posts/:id'), ({ params, request }) => {
    const post = getPost(params.id);
    if (!post) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({
      data: {
        ...post,
        user_name: author.name,
        is_editable: request.headers.has('Authorization'),
      },
    });
  }),
  http.get(getHandlerURI('/api/posts/:id/edit'), ({ params }) => {
    const post = getPost(params.id);
    if (!post) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ data: { ...post, is_open: true } });
  }),
];
