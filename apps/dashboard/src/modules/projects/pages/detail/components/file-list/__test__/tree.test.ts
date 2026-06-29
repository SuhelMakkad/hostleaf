import { describe, expect, it } from 'vitest';
import { buildTree, flattenTree, type FileEntry } from '../tree';

const file = (path: string, size = 0): FileEntry => ({ path, size });

describe('buildTree', () => {
  it('returns an empty array for no files', () => {
    expect(buildTree([])).toEqual([]);
  });

  it('keeps root-level files flat', () => {
    const tree = buildTree([file('about.html'), file('index.html')]);
    expect(tree.map((n) => n.name)).toEqual(['index.html', 'about.html']);
    expect(tree.every((n) => n.kind === 'file')).toBe(true);
  });

  it('nests files under folders by their path segments', () => {
    const tree = buildTree([file('assets/css/style.css')]);

    expect(tree).toHaveLength(1);
    const assets = tree[0];
    expect(assets).toMatchObject({ kind: 'folder', name: 'assets', path: 'assets' });

    const css = assets.kind === 'folder' ? assets.children[0] : null;
    expect(css).toMatchObject({ kind: 'folder', name: 'css', path: 'assets/css' });

    const style = css?.kind === 'folder' ? css.children[0] : null;
    expect(style).toMatchObject({ kind: 'file', name: 'style.css', path: 'assets/css/style.css' });
  });

  it('merges files that share a folder', () => {
    const tree = buildTree([file('assets/a.css'), file('assets/b.css')]);

    expect(tree).toHaveLength(1);
    const assets = tree[0];
    expect(assets.kind).toBe('folder');
    if (assets.kind === 'folder') {
      expect(assets.children.map((c) => c.name)).toEqual(['a.css', 'b.css']);
    }
  });

  it('pins index.html to the top, then files, then folders', () => {
    const tree = buildTree([
      file('assets/style.css'),
      file('zebra.html'),
      file('about.html'),
      file('index.html'),
    ]);

    expect(tree.map((n) => n.name)).toEqual(['index.html', 'about.html', 'zebra.html', 'assets']);
  });

  it('lists folders before files when sorted folders-first', () => {
    const tree = buildTree(
      [file('assets/style.css'), file('zebra.html'), file('about.html'), file('index.html')],
      'folders-first'
    );

    expect(tree.map((n) => n.name)).toEqual(['assets', 'index.html', 'about.html', 'zebra.html']);
  });

  it('applies the same ordering inside nested folders', () => {
    const tree = buildTree([
      file('pages/zebra.html'),
      file('pages/sub/deep.html'),
      file('pages/index.html'),
    ]);

    const pages = tree[0];
    expect(pages.kind).toBe('folder');
    if (pages.kind === 'folder') {
      // index.html first, other files next, sub-folder last.
      expect(pages.children.map((c) => c.name)).toEqual(['index.html', 'zebra.html', 'sub']);
    }
  });
});

describe('flattenTree', () => {
  it('flattens nested nodes with depth, folders before their children', () => {
    const tree = buildTree([file('index.html'), file('assets/css/style.css')]);
    const rows = flattenTree(tree, new Set());

    expect(rows.map((r) => ({ name: r.node.name, depth: r.depth }))).toEqual([
      { name: 'index.html', depth: 0 },
      { name: 'assets', depth: 0 },
      { name: 'css', depth: 1 },
      { name: 'style.css', depth: 2 },
    ]);
  });

  it('hides children of collapsed folders', () => {
    const tree = buildTree([file('assets/css/style.css')]);
    const rows = flattenTree(tree, new Set(['assets']));

    expect(rows.map((r) => r.node.name)).toEqual(['assets']);
  });

  it('collapses only the targeted folder, not its siblings', () => {
    const tree = buildTree([file('assets/a.css'), file('scripts/b.js')]);
    const rows = flattenTree(tree, new Set(['assets']));

    expect(rows.map((r) => r.node.name)).toEqual(['assets', 'scripts', 'b.js']);
  });
});
