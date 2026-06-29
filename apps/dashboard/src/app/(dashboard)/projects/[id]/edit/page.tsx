import { ProjectEditorPage } from '@/modules/projects/pages/editor';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ title: 'Edit project' });

export default async function ProjectEditPage({ params }: PageProps<'/projects/[id]/edit'>) {
  const { id } = await params;

  return <ProjectEditorPage projectId={id} />;
}
