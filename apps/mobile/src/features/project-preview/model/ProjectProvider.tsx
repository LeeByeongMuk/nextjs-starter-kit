import {
  createContext,
  type PropsWithChildren,
  useContext,
  useState,
} from 'react';
import { FormProvider } from 'react-hook-form';

import { PROJECT_DEFAULT_VALUES, type ProjectFormInput } from './form';
import useProjectForm from './useProjectForm';

interface Preview {
  project: ProjectFormInput;
  setProject: (value: ProjectFormInput) => void;
}

const PreviewContext = createContext<Preview | null>(null);

/** 편집 중인 값과 검증을 마친 미리보기를 앱이 열려 있는 동안만 보관한다. */
export function ProjectProvider({ children }: PropsWithChildren) {
  const methods = useProjectForm();
  const [project, setProject] = useState(PROJECT_DEFAULT_VALUES);

  return (
    <PreviewContext value={{ project, setProject }}>
      <FormProvider {...methods}>{children}</FormProvider>
    </PreviewContext>
  );
}

export function useProjectPreview() {
  const preview = useContext(PreviewContext);
  if (!preview) throw new Error('ProjectProvider가 필요합니다.');
  return preview;
}
