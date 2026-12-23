import { Toaster } from '@frontend-kit/ui';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import ErrorPage from './error';
import Loading from './loading';
import NotFound from './not-found';
import Page from './page';

describe('Starter 첫 화면', () => {
  test('API 연결 없이 첫 화면을 표시하고 빈 이름은 검증한다', async () => {
    render(<Page />);
    expect(
      screen.getByRole('heading', { level: 1, name: '새 프로젝트' })
    ).toBeInTheDocument();
    const name = screen.getByRole('textbox', { name: '서비스 이름' });
    fireEvent.change(name, { target: { value: ' ' } });
    fireEvent.click(screen.getByRole('button', { name: '미리보기 적용' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '서비스 이름을 입력해 주세요.'
    );
    expect(name).toHaveAttribute('aria-invalid', 'true');
  });

  test('이름 적용과 확인 대화상자의 취소·초기화가 동작한다', async () => {
    render(
      <>
        <Page />
        <Toaster />
      </>
    );
    const name = screen.getByRole('textbox', { name: '서비스 이름' });
    fireEvent.change(name, { target: { value: '나의 서비스' } });
    fireEvent.click(screen.getByRole('button', { name: '미리보기 적용' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: '나의 서비스' })
    ).toBeInTheDocument();
    expect(
      await screen.findByText('미리보기를 적용했습니다.')
    ).toBeInTheDocument();
    const reset = screen.getByRole('button', { name: '초기화' });
    reset.focus();
    fireEvent.click(reset);
    const dialog = screen.getByRole('alertdialog');
    const cancel = within(dialog).getByRole('button', { name: '취소' });
    expect(cancel).toHaveFocus();
    fireEvent.click(cancel);
    await waitFor(() => expect(dialog).not.toBeVisible());
    expect(reset).toHaveFocus();
    expect(name).toHaveValue('나의 서비스');
    fireEvent.click(reset);
    fireEvent.click(within(dialog).getByRole('button', { name: '초기화' }));
    await waitFor(() => expect(name).toHaveValue('새 프로젝트'));
    expect(
      screen.getByRole('heading', { level: 1, name: '새 프로젝트' })
    ).toBeInTheDocument();
  });
});

describe('라우트 상태', () => {
  test('오류는 다시 시도할 수 있으며 내부 오류를 노출하지 않는다', () => {
    const reset = jest.fn();
    render(<ErrorPage reset={reset} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      '화면을 불러오지 못했습니다.'
    );
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  test('로딩 상태와 404 복귀 경로를 표시한다', () => {
    const loading = render(<Loading />);
    expect(screen.getByRole('status')).toHaveTextContent('불러오는 중입니다.');
    loading.unmount();
    render(<NotFound />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '페이지를 찾을 수 없습니다.'
    );
    expect(screen.getByRole('link', { name: '시작 화면' })).toHaveAttribute(
      'href',
      '/'
    );
  });
});
