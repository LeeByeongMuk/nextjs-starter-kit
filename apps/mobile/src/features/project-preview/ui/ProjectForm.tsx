import {
  Button,
  Checkbox,
  ConfirmDialog,
  Input,
  Textarea,
} from '@frontend-kit/ui-native';
import { type ComponentRef, useRef, useState } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { AccessibilityInfo, Keyboard, StyleSheet, View } from 'react-native';

import { PROJECT_DEFAULT_VALUES, type ProjectFormInput } from '../model/form';
import { useProjectPreview } from '../model/ProjectProvider';

interface ProjectFormProps {
  onPreview: () => void;
  onReset: () => void;
}

/** 미리보기로 이동해도 원래 입력과 체크 상태를 유지한다. */
export default function ProjectForm({ onPreview, onReset }: ProjectFormProps) {
  const { control, handleSubmit, reset, setFocus, formState } =
    useFormContext<ProjectFormInput>();
  const { setProject } = useProjectPreview();
  const [confirmReset, setConfirmReset] = useState(false);
  const resetButton = useRef<ComponentRef<typeof Button>>(null);

  const preview = handleSubmit(values => {
    Keyboard.dismiss();
    setProject(values);
    onPreview();
  });

  const closeDialog = () => {
    setConfirmReset(false);
    requestAnimationFrame(() => {
      if (resetButton.current) {
        AccessibilityInfo.sendAccessibilityEvent?.(
          resetButton.current,
          'focus'
        );
      }
    });
  };

  const handleReset = () => {
    reset();
    setProject(PROJECT_DEFAULT_VALUES);
    closeDialog();
    onReset();
  };

  return (
    <View style={styles.form}>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <Input
            ref={field.ref}
            label="서비스 이름"
            placeholder="작은 서점"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            returnKeyType="next"
            onSubmitEditing={() => setFocus('description')}
          />
        )}
      />
      <View style={styles.description}>
        <Controller
          control={control}
          name="description"
          render={({ field, fieldState }) => (
            <Textarea
              ref={field.ref}
              label="소개 (선택)"
              placeholder="서비스를 짧게 소개해 주세요."
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="showDescription"
          render={({ field }) => (
            <Checkbox
              label="미리보기에 소개 표시"
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </View>
      <View style={styles.actions}>
        <Button busy={formState.isSubmitting} onPress={preview}>
          첫 화면 미리보기
        </Button>
        <Button
          ref={resetButton}
          variant="quiet"
          onPress={() => {
            Keyboard.dismiss();
            setConfirmReset(true);
          }}
        >
          초기화
        </Button>
      </View>
      <ConfirmDialog
        open={confirmReset}
        title="입력을 초기화할까요?"
        description="이름과 소개, 표시 설정을 처음 상태로 되돌립니다."
        confirmLabel="초기화하기"
        onCancel={closeDialog}
        onConfirm={handleReset}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 24 },
  description: { gap: 8 },
  actions: { gap: 8 },
});
