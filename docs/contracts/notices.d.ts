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
