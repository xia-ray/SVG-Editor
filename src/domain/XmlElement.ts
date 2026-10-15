export class XmlElement {
  constructor(readonly name: string, private readonly attrs: Readonly<Record<string, string>>, private readonly content: string | readonly XmlElement[] = []) {}
  attributes(): Readonly<Record<string, string>> { return { ...this.attrs }; }
  children(): readonly XmlElement[] { return typeof this.content === 'string' ? [] : [...this.content]; }
  text(): string { return typeof this.content === 'string' ? this.content : ''; }
  private escape(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\r/g, '&#13;').replace(/\n/g, '&#10;').replace(/\t/g, '&#9;');
  }
  serialize(indent = ''): string {
    const attrs = Object.entries(this.attrs).map(([key, value]) => ` ${key}="${this.escape(value)}"`).join('');
    if (typeof this.content === 'string') return `${indent}<${this.name}${attrs}>${this.escape(this.content)}</${this.name}>`;
    if (!this.content.length) return `${indent}<${this.name}${attrs}/>`;
    return `${indent}<${this.name}${attrs}>\n${this.content.map(child => child.serialize(indent + '  ')).join('\n')}\n${indent}</${this.name}>`;
  }
}
