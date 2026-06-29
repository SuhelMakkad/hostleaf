import { addCollection, Icon, type IconProps } from '@iconify/react';
import { createElement } from 'react';
import iconData from './file-icons-data.json';

// Register the trimmed vscode-icons set (`file-icons-data.json`) once, so icons
// render offline with no runtime CDN fetch.
addCollection(iconData);

const PREFIX = iconData.prefix;

// Map a file extension to a vscode-icons name, so the tree and tabs read at a
// glance with familiar IDE icons. Anything unmapped falls back to a generic
// file. Names must exist in `file-icons-data.json`.
const ICONS: Record<string, string> = {
  '.html': 'file-type-html',
  '.htm': 'file-type-html',
  '.css': 'file-type-css',
  '.js': 'file-type-js',
  '.mjs': 'file-type-js',
  '.cjs': 'file-type-js',
  '.map': 'file-type-js',
  '.xml': 'file-type-xml',
  '.json': 'file-type-json',
  '.webmanifest': 'file-type-json',
  '.svg': 'file-type-svg',
  '.png': 'file-type-image',
  '.jpg': 'file-type-image',
  '.jpeg': 'file-type-image',
  '.gif': 'file-type-image',
  '.webp': 'file-type-image',
  '.avif': 'file-type-image',
  '.ico': 'file-type-image',
  '.bmp': 'file-type-image',
  '.woff': 'file-type-font',
  '.woff2': 'file-type-font',
  '.ttf': 'file-type-font',
  '.otf': 'file-type-font',
  '.eot': 'file-type-font',
  '.mp4': 'file-type-video',
  '.webm': 'file-type-video',
  '.mp3': 'file-type-audio',
  '.ogg': 'file-type-audio',
  '.wav': 'file-type-audio',
  '.txt': 'file-type-text',
  '.csv': 'file-type-excel',
  '.pdf': 'file-type-pdf2',
};

const FALLBACK = 'default-file';

const extOf = (p: string): string => {
  const slash = p.lastIndexOf('/');
  const name = slash === -1 ? p : p.slice(slash + 1);
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot).toLowerCase();
};

/** Iconify name (incl. prefix) for the icon representing a file's type. */
export const fileIcon = (p: string): string => `${PREFIX}:${ICONS[extOf(p)] ?? FALLBACK}`;

/** Renders the IDE-style icon for a file path. Size/spacing via `className`. */
export const FileIcon = ({ path, ...props }: Omit<IconProps, 'icon'> & { path: string }) =>
  createElement(Icon, { icon: fileIcon(path), ...props });
