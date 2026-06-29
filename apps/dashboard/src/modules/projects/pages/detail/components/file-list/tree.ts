export type FileEntry = { path: string; size: number; updatedAt?: Date | null };

export type FileNode = { kind: 'file'; name: string; path: string; file: FileEntry };
export type FolderNode = {
  kind: 'folder';
  name: string;
  path: string;
  children: TreeNode[];
};
export type TreeNode = FileNode | FolderNode;

export type FlatRow = { node: TreeNode; depth: number };

/** Whether files or folders are listed first within each level. */
export type SortMode = 'files-first' | 'folders-first';

export function buildTree(files: FileEntry[], sort: SortMode = 'files-first'): TreeNode[] {
  const root: FolderNode = { kind: 'folder', name: '', path: '', children: [] };

  for (const file of files) {
    const segments = file.path.split('/').filter(Boolean);
    let current = root;

    segments.forEach((segment, index) => {
      const isLeaf = index === segments.length - 1;
      const segmentPath = segments.slice(0, index + 1).join('/');

      if (isLeaf) {
        current.children.push({ kind: 'file', name: segment, path: file.path, file });
        return;
      }

      let next = current.children.find(
        (child): child is FolderNode => child.kind === 'folder' && child.name === segment
      );
      if (!next) {
        next = { kind: 'folder', name: segment, path: segmentPath, children: [] };
        current.children.push(next);
      }
      current = next;
    });
  }

  return sortNodes(root.children, sort);
}

// Files and folders grouped per `sort` ('files-first' or 'folders-first').
// index.html is pinned to the very top of the file group; within each group, alphabetical.
function sortNodes(nodes: TreeNode[], sort: SortMode): TreeNode[] {
  for (const node of nodes) {
    if (node.kind === 'folder') node.children = sortNodes(node.children, sort);
  }
  return nodes.sort((a, b) => {
    if (a.kind !== b.kind) {
      const fileFirst = a.kind === 'file' ? -1 : 1;
      return sort === 'folders-first' ? -fileFirst : fileFirst;
    }
    if (a.kind === 'file' && b.kind === 'file') {
      const aIndex = a.name === 'index.html';
      const bIndex = b.name === 'index.html';
      if (aIndex !== bIndex) return aIndex ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

export function flattenTree(nodes: TreeNode[], collapsed: Set<string>, depth = 0): FlatRow[] {
  const rows: FlatRow[] = [];
  for (const node of nodes) {
    rows.push({ node, depth });
    if (node.kind === 'folder' && !collapsed.has(node.path)) {
      rows.push(...flattenTree(node.children, collapsed, depth + 1));
    }
  }
  return rows;
}
