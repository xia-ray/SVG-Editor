export interface DirectoryEntry { name: string; directory: boolean; }
export interface Directory {
  cwd(): string;
  entries(path: string): DirectoryEntry[];
}
