import { Metadata } from 'next';

type PageMetaDataOptions = {
  title: string;
  description?: string;
  locale?: string;
  /** Keep the page out of search indexes (e.g. internal/comparison pages). */
  noindex?: boolean;
};

export const getPageMetaData = (options: PageMetaDataOptions): Metadata => {
  const suffix = 'Previews';

  return {
    title: options.title ? `${options.title} | ${suffix}` : suffix,
    description: options.description,
    robots: options.noindex ? { index: false, follow: false } : undefined,
  };
};
