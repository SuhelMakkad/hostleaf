// Pins the CommentsApi semantics (identity minting, delete vs soften,
// roots-only resolve, own-comments-only edits) that the future Worker API must
// reproduce.
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApi, MOCK_IDENTITY_KEY } from '../api/mock';
import type { CommentsApi } from '../api/types';
import type { CommentAnchor } from '../types';

const anchor: CommentAnchor = {
  v: 1,
  selector: 'body',
  xPct: 0,
  yPct: 0,
  pageXPct: 0,
  pageYPx: 0,
};

let api: CommentsApi;

const createRoot = (body = 'a root comment') =>
  api.createComment({ path: '/page', anchor, body, displayName: 'Alice' });

/** Swap the stored identity, as if another browser was commenting. */
const becomeSomeoneElse = () =>
  localStorage.setItem(
    MOCK_IDENTITY_KEY,
    JSON.stringify({ commenterId: 'other-id', displayName: 'Bob' })
  );

beforeEach(() => {
  localStorage.clear();
  api = createMockApi();
});

describe('identity', () => {
  it('mints an identity on first comment and remembers it', async () => {
    expect(await api.getCommenter()).toBeNull();
    const created = await createRoot();
    const me = await api.getCommenter();
    expect(me?.displayName).toBe('Alice');
    expect(created.commenterId).toBe(me?.commenterId);

    // Next comment needs no name.
    const second = await api.createComment({ path: '/page', anchor, body: 'again' });
    expect(second.commenterId).toBe(me?.commenterId);
  });

  it('rejects the first comment without a display name', async () => {
    await expect(api.createComment({ path: '/page', anchor, body: 'x' })).rejects.toThrow(
      /display name/
    );
  });

  it('renaming keeps the same commenterId', async () => {
    const before = await api.setCommenter('Alice');
    const after = await api.setCommenter('Alicia');
    expect(after.commenterId).toBe(before.commenterId);
    expect(after.displayName).toBe('Alicia');
  });
});

describe('listing', () => {
  it('scopes comments to their page path and normalizes the leading slash', async () => {
    await createRoot();
    await api.createComment({ path: '/other', anchor, body: 'elsewhere' });
    expect(await api.listComments('/page')).toHaveLength(1);
    expect(await api.listComments('page')).toHaveLength(1);
    expect(await api.listComments('/other')).toHaveLength(1);
  });
});

describe('replies', () => {
  it('threads replies under a root', async () => {
    const root = await createRoot();
    const reply = await api.createReply(root.id, { body: 'a reply' });
    expect(reply.parentId).toBe(root.id);
    expect(reply.anchor).toBeNull();
    expect(reply.pagePath).toBe(root.pagePath);
  });

  it('rejects replying to a reply or to a missing thread', async () => {
    const root = await createRoot();
    const reply = await api.createReply(root.id, { body: 'a reply' });
    await expect(api.createReply(reply.id, { body: 'nested' })).rejects.toThrow(/not found/);
    await expect(api.createReply('nope', { body: 'x' })).rejects.toThrow(/not found/);
  });
});

describe('editing', () => {
  it('updates own comments and stamps updatedAt', async () => {
    const root = await createRoot();
    expect(root.updatedAt).toBeNull();
    const updated = await api.updateComment(root.id, 'edited body');
    expect(updated.body).toBe('edited body');
    expect(updated.updatedAt).not.toBeNull();
  });

  it("rejects editing someone else's comment", async () => {
    const root = await createRoot();
    becomeSomeoneElse();
    await expect(api.updateComment(root.id, 'hijacked')).rejects.toThrow(/not your comment/);
  });

  it('validates bodies', async () => {
    const root = await createRoot();
    await expect(api.updateComment(root.id, '   ')).rejects.toThrow(/required/);
    await expect(api.updateComment(root.id, 'x'.repeat(4001))).rejects.toThrow(/too long/);
  });
});

describe('deleting', () => {
  it('hard-deletes a reply-less root', async () => {
    const root = await createRoot();
    expect(await api.deleteComment(root.id)).toBe('deleted');
    expect(await api.listComments('/page')).toHaveLength(0);
  });

  it('soft-deletes a root that has replies, keeping the thread skeleton', async () => {
    const root = await createRoot();
    await api.createReply(root.id, { body: 'keep me' });
    expect(await api.deleteComment(root.id)).toBe('softened');

    const after = await api.listComments('/page');
    const softened = after.find((c) => c.id === root.id)!;
    expect(softened.deleted).toBe(true);
    expect(softened.body).toBe('');
    expect(after.find((c) => c.parentId === root.id)).toBeDefined();
  });

  it('drops the softened root when its last reply is deleted', async () => {
    const root = await createRoot();
    const reply = await api.createReply(root.id, { body: 'last reply' });
    await api.deleteComment(root.id);
    expect(await api.deleteComment(reply.id)).toBe('deleted');
    expect(await api.listComments('/page')).toHaveLength(0);
  });

  it("rejects deleting someone else's comment", async () => {
    const root = await createRoot();
    becomeSomeoneElse();
    await expect(api.deleteComment(root.id)).rejects.toThrow(/not your comment/);
  });
});

describe('resolving', () => {
  it('toggles resolvedAt on roots', async () => {
    const root = await createRoot();
    await api.setResolved(root.id, true);
    let [listed] = await api.listComments('/page');
    expect(listed!.resolvedAt).not.toBeNull();

    await api.setResolved(root.id, false);
    [listed] = await api.listComments('/page');
    expect(listed!.resolvedAt).toBeNull();
  });

  it('rejects resolving a reply', async () => {
    const root = await createRoot();
    const reply = await api.createReply(root.id, { body: 'r' });
    await expect(api.setResolved(reply.id, true)).rejects.toThrow(/not found/);
  });
});
