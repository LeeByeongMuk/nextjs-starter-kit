import { createResource } from '@shared/api/resource';

import { PostFormSchema, PostSchema } from '../model/form';

/** 게시글 목록과 상세, 작성·수정·삭제에 사용하는 서버 요청 */
export const postApi = createResource('/posts', PostSchema, PostFormSchema);
