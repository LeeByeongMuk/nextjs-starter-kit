import base from '@frontend-kit/eslint-config/base';
import workspaceConfig from '@frontend-kit/eslint-config/workspace';

export default [...base, workspaceConfig(import.meta.dirname)];
