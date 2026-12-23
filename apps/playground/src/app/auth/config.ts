// server-only — excluded from @entities/auth barrel to keep client bundle clean
// eslint-disable-next-line boundaries/dependencies
import { fetchUser } from '@entities/auth/api/userServices';
// server-only — excluded from @features/auth-signin barrel to keep client bundle clean
// eslint-disable-next-line boundaries/dependencies
import { fetchSignIn } from '@features/auth-signin/api/signinService';
import { SESSION_MAX_AGE } from '@shared/config/auth';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '@shared/lib/accessToken';
import { ApiError } from '@shared/lib/api';
import { NextResponse } from 'next/server';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';

const signInPage = '/signin';

/** Auth.js 요청과 앱의 로그인, 로그아웃, 세션 확인을 연결한다. */
export const { handlers, signIn, signOut, auth } = NextAuth(request => ({
  session: {
    strategy: 'jwt',
    maxAge: SESSION_MAX_AGE,
  },
  events: {
    signOut: clearAccessToken,
  },
  providers: [
    Credentials({
      id: 'credentials',
      name: 'Credentials',
      credentials: {
        email: {
          label: 'Email',
          type: 'text',
          placeholder: 'your@mail.com',
        },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const signInData = await fetchSignIn(credentials);
        if (signInData === null) return null;

        const { access_token: accessToken } = signInData;
        const {
          data: { id, email, name, nickname },
        } = await fetchUser(accessToken);
        if (id !== String(signInData.id)) {
          throw new Error('로그인한 계정과 프로필이 일치하지 않습니다.');
        }

        const sessionExpiresAt =
          (Math.floor(Date.now() / 1000) + SESSION_MAX_AGE) * 1000;
        await setAccessToken(accessToken, sessionExpiresAt);

        return { id, email, name, nickname, sessionExpiresAt };
      },
    }),
  ],
  callbacks: {
    authorized({ auth, request }) {
      if (auth?.user) return true;

      const { pathname, search } = request.nextUrl;
      const signInUrl = new URL(signInPage, request.nextUrl.origin);
      signInUrl.searchParams.set('callbackUrl', pathname + search);
      return NextResponse.redirect(signInUrl);
    },
    async jwt({ token, user, trigger }) {
      if (user) {
        return {
          ...token,
          nickname: user.nickname,
          sessionExpiresAt: user.sessionExpiresAt,
        };
      }

      if (
        typeof token.sessionExpiresAt !== 'number' ||
        token.sessionExpiresAt <= Date.now() ||
        !(await getAccessToken())
      ) {
        return null;
      }

      if (
        trigger !== 'update' &&
        (request?.nextUrl.pathname !== '/api/auth/session' ||
          token.profileRefreshPending !== true)
      ) {
        return token;
      }

      try {
        const {
          data: { id, email, name, nickname },
        } = await fetchUser();
        if (id === token.sub) {
          return {
            ...token,
            email,
            name,
            nickname,
            profileRefreshPending: undefined,
          };
        }
      } catch (error) {
        if (
          !(error instanceof ApiError) ||
          (error.status !== 401 && error.status !== 403)
        ) {
          return { ...token, profileRefreshPending: true };
        }
      }

      await clearAccessToken();
      return null;
    },
    async session({ session, token }) {
      return {
        user: {
          id: token.sub ?? '',
          email: token.email ?? '',
          name: token.name ?? '',
          nickname: typeof token.nickname === 'string' ? token.nickname : '',
        },
        expires:
          typeof token.sessionExpiresAt === 'number'
            ? new Date(token.sessionExpiresAt).toISOString()
            : session.expires,
      };
    },
  },
  pages: {
    signIn: signInPage,
  },
}));
