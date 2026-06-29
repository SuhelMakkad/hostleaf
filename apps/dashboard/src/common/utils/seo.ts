import { Metadata } from 'next';

type PageMetaDataOptions = {
  title: string;
  description?: string;
  locale?: string;
};

export const getPageMetaData = (options: PageMetaDataOptions): Metadata => {
  const suffix = 'Previews';

  return {
    title: options.title ? `${options.title} | ${suffix}` : suffix,
    description: options.description,
  };
};
