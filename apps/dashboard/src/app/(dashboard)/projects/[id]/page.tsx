import { ProjectDetailPage } from '@/modules/projects/pages/detail';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ title: 'Project details' });

export default async function ProjectPage({ params }: PageProps<'/projects/[id]'>) {
  const { id } = await params;

  return <ProjectDetailPage projectId={id} />;
}
