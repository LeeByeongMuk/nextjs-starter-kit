import { expect } from 'playwright/test';

function tab(page) {
  // macOS WebKit에서는 링크와 버튼을 포함한 전체 초점 이동에 Option+Tab을 쓴다.
  const webkit = page.context().browser().browserType().name() === 'webkit';
  return page.keyboard.press(
    webkit && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab'
  );
}

async function checkWidth(page) {
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    )
    .toBeLessThanOrEqual(0);
}

async function checkPalette(page) {
  const palette = await page.evaluate(() => {
    const scheme = matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
    const body = getComputedStyle(document.body);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d');
    const luminance = color => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, alpha] = Array.from(
        context.getImageData(0, 0, 1, 1).data
      );
      if (alpha !== 255)
        throw new Error('본문의 글자와 배경은 불투명해야 합니다.');
      const linear = channel => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const ink = luminance(body.color);
    const paper = luminance(body.backgroundColor);
    return {
      scheme,
      applied: getComputedStyle(document.documentElement).colorScheme,
      lighterText: ink > paper,
      contrast: (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05),
    };
  });
  expect(palette.applied).toBe(palette.scheme);
  expect(palette.lighterText).toBe(palette.scheme === 'dark');
  expect(palette.contrast).toBeGreaterThanOrEqual(4.5);
}

async function checkSearch(page, template) {
  const form = page.getByRole('form', { name: '게시글 검색' });
  const keyword = form.getByRole('searchbox', { name: '제목 검색' });
  const category = form.getByRole('combobox', { name: '분류' });
  const submit = form.getByRole('button', { name: '검색', exact: true });
  const all = page.getByRole('table', { name: '검색 결과 5건' });
  await expect(all).toBeVisible();
  await checkPalette(page);
  await checkWidth(page);

  for (const forcedColors of ['none', 'active', 'none']) {
    await page.emulateMedia({ forcedColors });
    await expect
      .poll(() =>
        category.evaluate(element => {
          const style = getComputedStyle(element);
          return {
            forced: matchMedia('(forced-colors: active)').matches,
            arrow:
              style.appearance !== 'none' || style.backgroundImage !== 'none',
          };
        })
      )
      .toEqual({ forced: forcedColors === 'active', arrow: true });
  }

  if (template === 'next') {
    const skip = page.getByRole('link', { name: '본문으로 건너뛰기' });
    await tab(page);
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await tab(page);
    await expect(keyword).toBeFocused();
  }
  await keyword.fill('배포');
  await tab(page);
  await expect(category).toBeFocused();
  await category.selectOption({ label: '개발' });
  await tab(page);
  await expect(submit).toBeFocused();
  await page.keyboard.press('Enter');
  const result = page.getByRole('table', { name: '검색 결과 1건' });
  await expect(result.getByRole('row')).toHaveCount(2);
  await expect(result.getByText('배포 전 확인할 세 가지')).toBeVisible();
  await page.getByText('A2UI 메시지와 이벤트 보기').click();
  await expect(page.getByText('최근 검색 이벤트와 응답')).toBeVisible();
  await expect(page.getByText(/"sourceComponentId": "root"/)).toContainText(
    '"name": "filterPosts"'
  );
  await checkWidth(page);

  await keyword.fill('배포!');
  await keyword.press('Enter');
  await expect(form.getByRole('alert')).toHaveText(
    '문자와 숫자, 공백만 입력해 주세요.'
  );
  await expect(keyword).toHaveAttribute('aria-invalid', 'true');
  await expect(result).toBeVisible();
  await keyword.fill('없는 제목');
  await keyword.press('Enter');
  await expect(page.getByText(/일치하는 게시글이 없습니다/)).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await keyword.fill('');
  await category.selectOption({ label: '전체' });
  await submit.click();
  await expect(all.getByRole('row')).toHaveCount(6);
  await expect(form.getByRole('alert')).toHaveCount(0);
}

async function checkButtonNames(page) {
  await expect(page.getByRole('button', { name: '', exact: true })).toHaveCount(
    0
  );
}

async function checkPreview(page) {
  const field = page.getByRole('textbox', { name: '서비스 이름' });
  const title = page.getByRole('heading', { level: 1 });
  const reset = page.getByRole('button', { name: '초기화', exact: true });
  const dialog = page.getByRole('alertdialog', {
    name: '이름을 초기화할까요?',
  });
  const cancel = dialog.getByRole('button', { name: '취소' });
  await field.fill('이름 미리보기 테스트');
  await page.getByRole('button', { name: '미리보기 적용' }).click();
  await expect(title).toHaveText('이름 미리보기 테스트');
  await reset.press('Enter');
  await expect(cancel).toBeFocused();
  await checkButtonNames(page);
  await checkWidth(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(reset).toBeFocused();
  await expect(field).toHaveValue('이름 미리보기 테스트');
  await page.keyboard.press('Enter');
  await expect(cancel).toBeFocused();
  await tab(page);
  await expect(dialog.getByRole('button', { name: '초기화' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(field).toHaveValue('새 프로젝트');
  await expect(title).toHaveText('새 프로젝트');
}

/** API 없이 이름을 검증하고 적용·취소·초기화한 뒤 첫 화면을 확인한다. */
export async function verifyStarterHome(page) {
  const field = page.getByRole('textbox', { name: '서비스 이름' });
  await expect(field).toHaveValue('새 프로젝트');
  await checkPalette(page);
  await checkWidth(page);
  await field.fill(' ');
  await field.press('Enter');
  const message = '서비스 이름을 입력해 주세요.';
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(message);
  await expect(field).toHaveAccessibleDescription(message);
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await checkPreview(page);
  await expect(field).toHaveAttribute('aria-invalid', 'false');
  await checkWidth(page);
}

async function checkMember(page) {
  await page.getByRole('link', { name: '회원 관리' }).click();
  const member = page.getByRole('button', { name: /김서윤/ });
  const editor = page.getByRole('dialog', { name: '회원 상세' });
  const name = editor.getByLabel('이름', { exact: true });
  await member.press('Enter');
  await expect(name).toHaveValue('김서윤');
  await checkButtonNames(page);
  const detailUrl = page.url();
  await name.fill('수정 취소 테스트');
  await expect(name).toHaveValue('수정 취소 테스트');
  await checkWidth(page);
  await editor.getByRole('button', { name: '취소' }).click();
  await expect(editor).toBeHidden();
  await expect(member).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(name).toHaveValue('김서윤');
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();
  await expect(member).toBeFocused();

  await page.goto(detailUrl);
  await expect(name).toHaveValue('김서윤');
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();
  await expect(member).toBeFocused();
}

/** 생성 앱에서 검색, 키보드 이동, 입력 취소와 초점 복귀를 검증한다. */
export async function verifyInteractions(page, template) {
  await checkSearch(page, template);
  if (template === 'next') {
    await page.getByRole('link', { name: '홈', exact: true }).click();
    await expect(
      page.getByRole('textbox', { name: '서비스 이름' })
    ).toHaveValue('새 프로젝트');
    await checkPreview(page);
  } else await checkMember(page);
  await checkWidth(page);
}
