export interface DirectoryEntry {
  readonly name: string;
  readonly kind: 'directory' | 'file' | 'link' | 'other';
}
/** Target interface for directory adapters; cwd is independent of SVG document paths. */
export interface DirectoryReader {
  read(path: string): readonly DirectoryEntry[];
}
