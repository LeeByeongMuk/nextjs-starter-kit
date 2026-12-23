import { readCollection, saveCollection } from '@shared/lib/collection';
import { z } from 'zod';

import { samplePosts } from '../config/posts';
import { type Post, type PostFormInput, PostSchema } from './form';

const PostsSchema = z
  .array(PostSchema)
  .refine(posts => new Set(posts.map(post => post.id)).size === posts.length);

/** 다른 탭에서 저장한 글까지 포함해 현재 목록을 읽는다. */
export function readPosts() {
  return readCollection('posts', PostsSchema, samplePosts);
}

function checkVersion(posts: Post[], original: Post) {
  if (
    !posts.some(
      post => post.id === original.id && post.updatedAt === original.updatedAt
    )
  ) {
    throw new Error('게시글이 변경되었거나 삭제되었습니다.');
  }
}

/** 최초 작성자를 유지하며 수정하거나 목록 첫 행에 추가한다. */
export function savePost(input: PostFormInput, original?: Post) {
  const posts = readPosts();
  if (original) checkVersion(posts, original);
  const next = {
    ...input,
    id: original?.id ?? crypto.getRandomValues(new Uint32Array(4)).join('-'),
    author: original?.author ?? '운영팀',
    updatedAt: new Date().toISOString(),
  };
  const updated = original
    ? posts.map(post => (post.id === original.id ? next : post))
    : [next, ...posts];
  saveCollection('posts', PostsSchema.parse(updated));
  return next.id;
}

/** 삭제가 저장된 뒤에만 새 목록을 돌려준다. */
export function deletePost(original: Post) {
  const posts = readPosts();
  checkVersion(posts, original);
  const updated = PostsSchema.parse(
    posts.filter(post => post.id !== original.id)
  );
  saveCollection('posts', updated);
  return updated;
}
