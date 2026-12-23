import userData from '@shared/api/mocks/data/user.json';
import { getHandlerURI } from '@shared/lib/url';
import { http, HttpResponse } from 'msw/http';

/** 데모 로그인에만 실행 중인 서버의 API 토큰을 발급한다. */
export const createUserHandlers = (accessToken?: string) => [
  http.post(getHandlerURI('/api/users/signup'), () => {
    return HttpResponse.json(userData.signup);
  }),
  http.post(getHandlerURI(`/api/users/signin`), () => {
    const { signin } = userData;
    if (!accessToken) return HttpResponse.json(signin);
    return HttpResponse.json({
      ...signin,
      data: { ...signin.data, access_token: accessToken },
    });
  }),
  http.get(getHandlerURI(`/api/users`), () => {
    return HttpResponse.json(userData.get);
  }),
  http.put(getHandlerURI(`/api/users`), () => {
    return HttpResponse.json(userData.update);
  }),
  http.delete(getHandlerURI(`/api/users`), () => {
    return HttpResponse.json(userData.delete);
  }),
];
