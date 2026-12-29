export type Notice = {
  id: string;
  title: string;
  updatedAt: string;
  body: string;
};

export type NoticeSummary = { id: string; title: string; updatedAt: string };

export type NoticeList = {
  items: { id: string; title: string; updatedAt: string }[];
  page: number;
  total: number;
};

export type BoardFeed = {
  revision: number;
  layout: {
    title: string;
    blocks: (
      | {
          id: string;
          kind: 'banner';
          heading: string;
          body: string;
          tone: 'accent' | 'plain';
        }
      | { id: string; kind: 'notices'; heading: string; count: number }
      | { id: string; kind: 'text'; heading: string; body: string }
      | {
          id: string;
          kind: 'link';
          label: string;
          destination: 'notices' | 'home';
        }
    )[];
  };
  notices: {
    items: { id: string; title: string; updatedAt: string }[];
    total: number;
    page: 1;
  };
};
