export type Env = {
  DB: D1Database; PUBLIC_URL: string; GITHUB_ORG: string;
  GITHUB_CLIENT_ID?: string; GITHUB_CLIENT_SECRET?: string; DEV_LOGIN?: string;
};
export type Role = 'admin' | 'member';
export type User = { id: number; login: string; name: string; avatar: string; role: Role };
export type Status = 'draft' | 'review' | 'published';
export const POST_KINDS = ['article', 'announcement', 'product', 'solution', 'member'] as const;
export type PostKind = (typeof POST_KINDS)[number];
export type Post = {
  id: string; slug: string; title_vi: string; title_en: string; excerpt_vi: string; excerpt_en: string;
  body_vi: string; body_en: string; cover: string; tags: string; status: Status; author_id: number; version: number;
  created_at: string; updated_at: string; published_at: string | null; author?: string;
  kind: PostKind; project_id: string; pinned: number;
};
/** A README copied from GitHub. It is read like a post, but the repository is where it is written. */
export type Readme = { repo: string; branch: string; site: string; title_vi: string; title_en: string; excerpt_vi: string; excerpt_en: string; body_vi: string; body_en: string; len_vi: number; len_en: number; page_vi: string; page_en: string; pushed_at: string; updated_at: string; project_id?: string };
export type Member = {
  github_id: number; login: string; avatar: string; name: string; role_vi: string; role_en: string;
  focus_vi: string; focus_en: string; bio_vi: string; bio_en: string; link: string; visible: number; in_org: number; position: number;
  photo: string; email: string; website: string; facebook: string; linkedin: string;
  github: string; major_vi: string; major_en: string; school_vi: string; school_en: string; class_of: string;
};
export type Project = {
  id: string; name: string; summary_vi: string; summary_en: string; image: string; repo: string; site: string;
  body_vi: string; body_en: string; video: string; visible: number; position: number;
  gallery: string; process_vi: string; process_en: string; status: string; stack: string;
};
export type Message = { id: string; kind: 'general' | 'partner' | 'security'; name: string; email: string; org: string; body: string; lang: string; created_at: string; status: 'new' | 'handled' };
export const PROJECT_STATUS = ['', 'active', 'prototype', 'research', 'paused'] as const;
