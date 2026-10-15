/** Persistent XML node with revision-based subtree serialization caches. */
export class XmlElement {
  private static clock = 0;
  private currentRevision = ++XmlElement.clock;
  private cachedRevision = -1;
  private cached = '';
  private parent?: XmlElement;
  private attrs: Readonly<Record<string, string>>;
  private content: string | readonly XmlElement[];
  constructor(
    readonly name: string,
    attrs: Readonly<Record<string, string>>,
    content: string | readonly XmlElement[] = [],
  ) {
    this.attrs = { ...attrs };
    this.content = typeof content === 'string' ? content : [...content];
    for (const child of this.children()) child.parent = this;
  }
  get revision(): number {
    return this.currentRevision;
  }
  get serializedRevision(): number {
    return this.cachedRevision;
  }
  private invalidate(): void {
    this.currentRevision = ++XmlElement.clock;
    this.parent?.invalidate();
  }
  update(
    attrs: Readonly<Record<string, string>>,
    content: string | readonly XmlElement[] = this.content,
  ): void {
    const sameAttrs =
      Object.keys(attrs).length === Object.keys(this.attrs).length &&
      Object.entries(attrs).every(([key, value]) => this.attrs[key] === value);
    const children = this.children();
    const sameContent =
      typeof content === 'string' || typeof this.content === 'string'
        ? content === this.content
        : content.length === this.content.length &&
          content.every((child, i) => child === children[i]);
    if (sameAttrs && sameContent) return;
    for (const child of this.children()) if (child.parent === this) child.parent = undefined;
    this.attrs = { ...attrs };
    this.content = typeof content === 'string' ? content : [...content];
    for (const child of this.children()) child.parent = this;
    this.invalidate();
  }
  attributes(): Readonly<Record<string, string>> {
    return { ...this.attrs };
  }
  children(): readonly XmlElement[] {
    return typeof this.content === 'string' ? [] : [...this.content];
  }
  text(): string {
    return typeof this.content === 'string' ? this.content : '';
  }
  private escape(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/\r/g, '&#13;')
      .replace(/\n/g, '&#10;')
      .replace(/\t/g, '&#9;');
  }
  serialize(indent = ''): string {
    if (this.cachedRevision !== this.currentRevision) {
      const attrs = Object.entries(this.attrs)
        .map(([key, value]) => ` ${key}="${this.escape(value)}"`)
        .join('');
      if (typeof this.content === 'string')
        this.cached = `<${this.name}${attrs}>${this.escape(this.content)}</${this.name}>`;
      else if (!this.content.length) this.cached = `<${this.name}${attrs}/>`;
      else
        this.cached = `<${this.name}${attrs}>\n${this.content.map((child) => child.serialize('  ')).join('\n')}\n</${this.name}>`;
      this.cachedRevision = this.currentRevision;
    }
    // Cache relative indentation so moving a subtree never invalidates its own content.
    return indent
      ? this.cached
          .split('\n')
          .map((line) => indent + line)
          .join('\n')
      : this.cached;
  }
}
