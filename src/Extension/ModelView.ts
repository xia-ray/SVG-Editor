/** Immutable snapshots contain no mutable model objects. */
export interface ShapeView {
  readonly id: string;
  readonly kind: string;
  readonly tag: string;
  readonly label: string;
  readonly parentId: string | null;
  readonly childIds: readonly string[];
  readonly isContainer: boolean;
  readonly attributes: Readonly<Record<string, string>>;
  readonly content: string;
}
export interface ModelView {
  readonly width: number;
  readonly height: number;
  readonly rootIds: readonly string[];
  readonly nodes: readonly ShapeView[];
  readonly content: string;
  find(id: string): ShapeView;
}
export interface DocumentEvent {
  readonly type: 'opened' | 'changed' | 'saved';
  readonly document: ModelView;
}
