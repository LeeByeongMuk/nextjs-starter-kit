import { ErrorBoundary } from '@app/_layout';
import {
  Button,
  Checkbox,
  ConfirmDialog,
  Input,
  Toast,
  usePalette,
} from '@frontend-kit/ui-native';
import Loading from '@shared/ui/Loading';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react-native';
import { AccessibilityInfo, useColorScheme } from 'react-native';

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('상태와 복구', () => {
  test('불러오는 중에는 상태를 읽을 수 있다', async () => {
    await render(<Loading />);
    expect(
      screen.getByRole('progressbar', {
        name: '화면을 불러오는 중',
        busy: true,
      })
    ).toBeOnTheScreen();
  });

  test('내부 오류를 노출하지 않고 다시 시도한다', async () => {
    const retry = jest.fn(async () => undefined);
    await render(
      <ErrorBoundary error={new Error('내부 진단 내용')} retry={retry} />
    );
    expect(screen.queryByText(/내부 진단/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  test('처리 중인 버튼은 이름을 유지하고 연속 입력을 막는다', async () => {
    const onPress = jest.fn();
    await render(
      <Button busy onPress={onPress}>
        미리보기
      </Button>
    );
    const button = screen.getByRole('button', { name: '미리보기', busy: true });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  test('확인창의 뒤로 가기와 화면 읽기 닫기는 변경을 적용하지 않는다', async () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    await render(
      <ConfirmDialog
        open
        title="되돌릴까요?"
        description="모든 입력을 지웁니다."
        confirmLabel="지우기"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );
    await fireEvent(screen.getByTestId('confirm-dialog'), 'requestClose');
    await fireEvent(screen.getByTestId('confirm-panel'), 'accessibilityEscape');
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('완료 안내를 읽어 주고 시간이 지나면 닫는다', async () => {
    jest.useFakeTimers();
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const onDismiss = jest.fn();
    await render(<Toast message="초기화했습니다." onDismiss={onDismiss} />);
    expect(announce).toHaveBeenCalledWith('초기화했습니다.');
    expect(onDismiss).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(3500);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('테마와 접근성', () => {
  test('시스템 테마가 없으면 밝은 배경을 쓰고 어두운 환경에서는 반전한다', async () => {
    const scheme = jest.mocked(useColorScheme).mockReturnValue(null);
    const { result, rerender } = await renderHook(usePalette);
    const light = result.current;
    scheme.mockReturnValue('light');
    await rerender({});
    expect(result.current).toBe(light);
    scheme.mockReturnValue('dark');
    await rerender({});
    expect(result.current.paper).not.toBe(light.paper);
    expect(result.current.ink).not.toBe(light.ink);
    scheme.mockReturnValue('light');
  });

  test('입력 초점과 오류를 표시하고 선택 상태를 전달한다', async () => {
    const onBlur = jest.fn();
    const onChange = jest.fn();
    await render(
      <>
        <Input label="이름" onBlur={onBlur} />
        <Input label="소개" error="소개를 줄여 주세요." />
        <Checkbox label="소개 표시" checked={false} onChange={onChange} />
      </>
    );
    const input = screen.getByLabelText('이름');
    await fireEvent(input, 'focus');
    expect(input).toHaveStyle({ borderWidth: 2 });
    await fireEvent(input, 'blur');
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('소개')).toHaveProp(
      'accessibilityHint',
      '소개를 줄여 주세요.'
    );
    const checkbox = screen.getByRole('checkbox', { checked: false });
    await fireEvent(checkbox, 'focus');
    await fireEvent.press(checkbox);
    await fireEvent(checkbox, 'blur');
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
