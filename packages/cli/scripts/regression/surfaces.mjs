import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

import { chromium } from 'playwright';
import { expect } from 'playwright/test';

import { preview } from './preview.mjs';

const apps = join(import.meta.dirname, '../../../../apps');
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function assistant(page) {
  const title = '일요일 점검 안내';
  const body = '오전 9시에 시작합니다.';
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '공지 초안 도우미'
  );
  await button(page, '초안 작성').press('Enter');
  await button(page, '작성 중단').press('Enter');
  await button(page, '오류 재현').click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    '다시 시도'
  );
  await button(page, '다시 시도').click();
  await button(page, '거절').click();
  await expect(page.getByText(/초안을 거절했습니다/)).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /보관한 초안 [1-9]/ })
  ).toHaveCount(0);
  await button(page, '초안 작성').click();
  await page.getByLabel('공지 제목', { exact: true }).fill(title);
  const input = page.getByLabel('공지 본문', { exact: true });
  await input.fill('<b>오전 9시</b>에 시작합니다.');
  await expect(page.getByRole('form').getByRole('alert')).toContainText(
    '일반 텍스트'
  );
  const article = page.getByRole('article', { name: '공지 미리보기' });
  await expect(article).toHaveCount(0);
  await input.fill(body);
  await expect(article).toContainText(body);
  await expect(article.locator('b')).toHaveCount(0);
  await button(page, '승인하고 초안 저장').press('Enter');
  const saved = page.getByRole('heading', { name: '보관한 초안 1건' });
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(saved).toBeVisible();
  await page.getByText(title, { exact: true }).click();
  await expect(page.getByText(body, { exact: true })).toBeVisible();
}

async function inspect(browser, url, run) {
  const page = await browser.newPage({
    viewport: { width: 360, height: 820 },
    colorScheme: 'dark',
    serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.name));
  await page.route('**/*', route => {
    const { origin, protocol } = new URL(route.request().url());
    if (
      protocol === 'data:' ||
      protocol === 'blob:' ||
      origin === new URL(url).origin
    )
      return route.continue();
    errors.push('외부 네트워크 요청');
    return route.abort();
  });
  try {
    await page.goto(url);
    await run(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(page.viewportSize().width);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  await preview(
    join(apps, 'playground'),
    'next',
    url => inspect(browser, url, assistant),
    {
      path: '/assistant',
      env: { AUTH_SECRET: randomUUID(), AUTH_TRUST_HOST: 'true' },
    }
  );
} finally {
  await browser.close();
}
process.stdout.write('공지 초안 승인과 탭별 저장 검증을 통과했습니다.\n');
