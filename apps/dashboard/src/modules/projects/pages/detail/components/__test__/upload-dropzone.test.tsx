import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UploadDropzone } from '../upload-dropzone';

const { prepare, track } = vi.hoisted(() => ({ prepare: vi.fn(), track: vi.fn() }));
vi.mock('@/lib/analytics', () => ({ track }));
vi.mock('@/components/providers/trpc', () => ({
  useTRPC: () => ({
    project: {
      createUploadUrls: { mutationOptions: () => ({ mutationFn: prepare }) },
      purgeUploads: { mutationOptions: () => ({ mutationFn: async () => ({}) }) },
      files: { queryFilter: () => ({ queryKey: ['files'] }) },
    },
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('Upload funnel', () => {
  it('records a read failure without sending the dropped path or starting an upload', async () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <UploadDropzone projectId="private-project" />
      </QueryClientProvider>
    );
    const item = {
      kind: 'file',
      webkitGetAsEntry: () => {
        throw new Error('private path');
      },
    };
    fireEvent.drop(container.firstElementChild!, { dataTransfer: { files: [], items: [item] } });
    const attributes = { upload_method: 'drop', has_zip: false };
    await waitFor(() =>
      expect(track.mock.calls).toEqual([
        ['upload_started', attributes],
        ['upload_failed', { ...attributes, failure_stage: 'read' }],
      ])
    );
    expect(prepare).not.toHaveBeenCalled();
  });

  it.each(['expand', 'prepare', 'transfer', 'success'])(
    'records only one outcome for %s',
    async (stage) => {
      const client = new QueryClient();
      const { container } = render(
        <QueryClientProvider client={client}>
          <UploadDropzone projectId="private-project" />
        </QueryClientProvider>
      );
      const target = {
        url: 'https://private.example/signed',
        path: 'private.css',
        contentType: 'text/css',
      };
      if (stage === 'prepare') prepare.mockRejectedValueOnce(new Error('private message'));
      else if (stage !== 'expand') prepare.mockResolvedValueOnce([target, target]);
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: stage === 'success' }));

      const files =
        stage === 'expand'
          ? [new File(['bad zip'], 'private.zip')]
          : [new File(['html'], 'index.html'), new File(['css'], 'private.css')];
      fireEvent.change(container.querySelector('input[type=file]')!, { target: { files } });

      const attributes = { upload_method: 'files', has_zip: stage === 'expand' };
      await waitFor(() =>
        expect(track.mock.calls).toEqual([
          ['upload_started', attributes],
          stage === 'success'
            ? [
                'site_published',
                { ...attributes, file_count: 2, has_index: true, duration_ms: expect.any(Number) },
              ]
            : ['upload_failed', { ...attributes, failure_stage: stage }],
        ])
      );
    }
  );
});
