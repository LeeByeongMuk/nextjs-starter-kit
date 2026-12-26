import fsdConfig from '@frontend-kit/eslint-config/fsd';
import reactConfig from '@frontend-kit/eslint-config/react';

const root = import.meta.dirname;
export default [...reactConfig(root), fsdConfig(root)];
