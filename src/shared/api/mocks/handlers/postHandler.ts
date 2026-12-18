import postData from '@shared/api/mocks/data/post.json';
import { getHandlerURI } from '@shared/lib/url';
import { http, HttpResponse } from 'msw/http';

/** Jest에서 검색 조건과 경로에 관계없이 고정된 게시글을 제공한다. */
export const postReadHandler = [
  http.get(getHandlerURI('/api/posts'), () => {
    return HttpResponse.json(postData.getAll);
  }),
  http.get(getHandlerURI('/api/posts/:id'), () => {
    return HttpResponse.json(postData.getById);
  }),
  http.get(getHandlerURI('/api/posts/:id/edit'), () => {
    return HttpResponse.json(postData.getEdit);
  }),
];

/** 개발 서버와 Jest 모두 게시글 변경 결과를 저장하지 않는다. */
export const postWriteHandler = [
  http.post(getHandlerURI('/api/posts'), () => {
    return HttpResponse.json(postData.create);
  }),
  http.put(getHandlerURI('/api/posts/:id'), () => {
    return HttpResponse.json(postData.update);
  }),
  http.delete(getHandlerURI('/api/posts/:id'), () => {
    return HttpResponse.json(postData.delete);
  }),
];
