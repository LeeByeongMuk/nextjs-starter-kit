import base from './base.mjs';
import workspaceConfig from './workspace.mjs';

export default [...base, workspaceConfig(import.meta.dirname)];
