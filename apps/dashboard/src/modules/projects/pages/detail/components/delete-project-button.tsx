'use client';

import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@workspace/ui/components/button';
import { routes } from '@/constants/routes';
import { DeleteProjectDialog } from '@/modules/projects/components/delete-project-dialog';

export function DeleteProjectButton({ project }: { project: { id: string; name: string } }) {
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <Button variant="destructive" size="sm" onClick={() => setDeleting(true)}>
        <Trash2 />
        Delete
      </Button>
      <DeleteProjectDialog
        project={project}
        open={deleting}
        onOpenChange={setDeleting}
        redirectTo={routes.home}
      />
    </>
  );
}
