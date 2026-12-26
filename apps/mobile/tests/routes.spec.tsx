import PreviewRoute from '@app/preview';
import {
  fireEvent,
  renderRouter,
  screen,
  testRouter,
} from 'expo-router/testing-library';

const button = (name: string) => screen.getByRole('button', { name });
const input = (label: string) => screen.getByLabelText(label);

describe('모바일 첫 화면', () => {
  test('미리보기에서 오류가 나도 같은 화면에서 재시도하고 편집 내용을 보존한다', async () => {
    let unavailable = true;
    const app = await renderRouter({
      appDir: './src/app',
      overrides: {
        preview: function RetryablePreview() {
          if (unavailable) throw new Error('미리보기 내부 오류');
          return <PreviewRoute />;
        },
      },
    });
    await fireEvent.changeText(input('서비스 이름'), '임시 입력');
    await fireEvent.press(button('첫 화면 미리보기'));
    const retry = await screen.findByRole('button', { name: '다시 시도' });
    expect(screen.queryByText('미리보기 내부 오류')).toBeNull();
    unavailable = false;
    await fireEvent.press(retry);
    expect(app.getPathname()).toBe('/preview');
    expect(screen.getByText('임시 입력')).toBeOnTheScreen();
    await fireEvent.press(button('다시 편집'));
    expect(input('서비스 이름')).toHaveDisplayValue('임시 입력');
  });

  test('빈 이름과 너무 긴 이름·소개는 미리보기로 이동하기 전에 검증한다', async () => {
    const app = await renderRouter('./src/app');

    await fireEvent.changeText(input('서비스 이름'), '   ');
    await fireEvent.press(button('첫 화면 미리보기'));
    expect(
      await screen.findByText('서비스 이름을 입력해 주세요.')
    ).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');

    await fireEvent.changeText(input('서비스 이름'), '가'.repeat(41));
    await fireEvent.changeText(input('소개 (선택)'), '나'.repeat(121));
    await fireEvent.press(button('첫 화면 미리보기'));
    expect(
      await screen.findByText('서비스 이름은 40자 이하로 입력해 주세요.')
    ).toBeOnTheScreen();
    expect(
      screen.getByText('소개는 120자 이하로 입력해 주세요.')
    ).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');
  });

  test('이름과 소개의 공백을 정리해 보여 주고 뒤로 가면 입력한 원문을 유지한다', async () => {
    const app = await renderRouter('./src/app');
    await fireEvent.changeText(input('서비스 이름'), '  작은 서점  ');
    await fireEvent(input('서비스 이름'), 'submitEditing');
    await fireEvent.changeText(
      input('소개 (선택)'),
      '  오늘 읽을 책을 만나요.  '
    );
    await fireEvent.press(button('첫 화면 미리보기'));

    expect(
      await screen.findByRole('header', { name: '작은 서점' })
    ).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/preview');
    expect(app.getSearchParams()).toEqual({});
    expect(screen.getByText('오늘 읽을 책을 만나요.')).toBeOnTheScreen();
    await testRouter.back('/');
    expect(input('서비스 이름')).toHaveDisplayValue('  작은 서점  ');
    expect(input('소개 (선택)')).toHaveDisplayValue(
      '  오늘 읽을 책을 만나요.  '
    );
  });

  test('소개를 숨기고 미리 본 뒤 초기화를 취소하거나 확정할 수 있다', async () => {
    await renderRouter('./src/app');
    await fireEvent.changeText(input('서비스 이름'), '작은 서점');
    await fireEvent.changeText(input('소개 (선택)'), '나만 볼 소개');
    await fireEvent.press(screen.getByRole('checkbox', { checked: true }));
    await fireEvent.press(button('첫 화면 미리보기'));
    const edit = await screen.findByRole('button', { name: '다시 편집' });
    expect(screen.queryByText('나만 볼 소개')).toBeNull();
    await fireEvent.press(edit);

    await fireEvent.press(button('초기화'));
    await fireEvent.press(button('취소'));
    expect(input('서비스 이름')).toHaveDisplayValue('작은 서점');
    expect(screen.getByRole('checkbox', { checked: false })).toBeOnTheScreen();
    await fireEvent.press(button('초기화'));
    await fireEvent.press(button('초기화하기'));
    expect(input('서비스 이름')).toHaveDisplayValue('새 프로젝트');
    expect(screen.getByRole('checkbox', { checked: true })).toBeOnTheScreen();
    expect(screen.getByText('처음 상태로 돌아왔습니다.')).toBeOnTheScreen();
    await testRouter.navigate('/preview');
    expect(
      screen.getByRole('header', { name: '새 프로젝트' })
    ).toBeOnTheScreen();
  });

  test('미리보기로 바로 들어오면 기본값과 편집으로 돌아갈 경로가 있다', async () => {
    const app = await renderRouter('./src/app', { initialUrl: '/preview' });
    expect(
      screen.getByRole('header', { name: '새 프로젝트' })
    ).toBeOnTheScreen();
    expect(testRouter.canGoBack()).toBe(true);
    await fireEvent.press(button('다시 편집'));
    expect(app.getPathname()).toBe('/');
    expect(input('서비스 이름')).toHaveDisplayValue('새 프로젝트');
  });

  test('없는 주소는 편집 화면에서 다시 시작할 수 있다', async () => {
    const app = await renderRouter('./src/app', { initialUrl: '/unknown' });
    expect(screen.getByText('화면을 찾을 수 없습니다')).toBeOnTheScreen();
    await fireEvent.press(button('편집 화면으로'));
    expect(app.getPathname()).toBe('/');
    expect(button('첫 화면 미리보기')).toBeOnTheScreen();
  });
});
