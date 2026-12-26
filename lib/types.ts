export type Issue = {
  id: string;
  volume: number;
  number: number;
  term: string;
  year: number;
  published: boolean;
};

export type Article = {
  id: string;
  issue_id: string;
  slug: string;
  kind: string;
  title: string;
  authors: string[];
  abstract: string;
  topics: string[];
  first_page: number | null;
  last_page: number | null;
  pdf_path: string | null;
  sort: number;
  published: boolean;
};

export type Post = {
  id: string;
  slug: string;
  title: string;
  authors: string[];
  editor: string;
  summary: string;
  topics: string[];
  body: string;
  published: boolean;
  published_on: string | null;
};

export type Member = {
  id: string;
  section_id: string;
  name: string;
  role: string;
  note: string;
  sort: number;
};

export type Section = { id: string; title: string; empty_note: string; sort: number };

export type Step = { title: string; when: string; detail: string };
export type Term = { label: string; value: string };

export type Settings = {
  masthead_volume: string;
  recruitment_term: string;
  recruitment_steps: Step[];
  member_terms: Term[];
  citation_name: string;
};

export type Admin = {
  user_id: string;
  email: string;
  name: string;
  must_change_password: boolean;
  added_at: string;
};

export type Announcement = {
  id: string;
  message: string;
  link_label: string;
  link_url: string;
  starts_at: string;
  ends_at: string | null;
};
