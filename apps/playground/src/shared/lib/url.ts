export const getHandlerURI = (path: string): string => {
  if (process.env.NODE_ENV === 'test') {
    const domain = process.env.APP_API_URL || 'http://localhost:9090';
    return `${domain}${path}`;
  }

  return path;
};

/** 브라우저에서 문서를 이동하거나 현재 주소를 다시 연다. */
export const documentNavigation = {
  assign(url: string) {
    window.location.assign(url);
  },
  reload() {
    window.location.reload();
  },
};
