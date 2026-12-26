import fsdConfig from '@frontend-kit/eslint-config/fsd';
import nativeConfig from '@frontend-kit/eslint-config/native';

const root = import.meta.dirname;

export default [...nativeConfig(root), fsdConfig(root)];
