import { SvgValue } from "./SvgValue";

export abstract class Shape {
  private attributes = new Map<string, string>();
  abstract readonly tag: string;
  protected abstract blank(): Shape;

  protected constructor(
    readonly id: string,
    readonly geometry: readonly string[],
    private readonly horizontal: readonly string[],
    private readonly vertical: readonly string[],
    readonly paint?: string,
  ) {
    if (!id || /\s/u.test(id)) throw new Error("invalid id: " + id);
    SvgValue.xml(id);
  }

  get kind(): string { return this.tag; }
  get label(): string { return this.kind + "#" + this.id; }
  get creationMessage(): string { return this.label + " created"; }
  get children(): readonly Shape[] { return []; }
  get content(): string { return ""; }
  get entries(): ReadonlyMap<string, string> { return this.attributes; }

  attribute(key: string): string | undefined { return this.attributes.get(key); }

  protected coordinate(key: string): number {
    return Number(this.attribute(key) ?? 0);
  }

  set(key: string, value: string): void {
    if (this.geometry.includes(key) || key === "stroke-width") {
      const n = SvgValue.number(value);
      if (!(this.horizontal.includes(key) || this.vertical.includes(key)) && n < 0) {
        throw new Error(key + " must be nonnegative");
      }
      this.attributes.set(key, String(n));
    } else if (key === "fill" || key === "stroke") {
      this.attributes.set(key, SvgValue.xml(value));
    } else {
      throw new Error("unknown attribute: " + key);
    }
  }

  // External SVG can carry presentation and namespace attributes outside the CLI whitelist.
  importAttribute(key: string, value: string): void {
    if (this.geometry.includes(key)) this.set(key, value.replace(/px$/, ""));
    else this.attributes.set(key, value);
  }

  protected prependTransform(value: string): void {
    this.attributes.set("transform", value + " " + this.attribute("transform"));
  }

  move(dx: number, dy: number): void {
    if (this.attribute("transform")) {
      this.prependTransform("translate(" + dx + "," + dy + ")");
      return;
    }
    for (const key of this.horizontal) this.set(key, String(this.coordinate(key) + dx));
    for (const key of this.vertical) this.set(key, String(this.coordinate(key) + dy));
    for (const child of this.children) child.move(dx, dy);
  }

  scale(factor: number): void {
    SvgValue.positive(factor, "scale factor must be positive");
    if (this.attribute("transform")) {
      // Geometry changes below as well. Conjugate the local transform so its
      // translation scales once, even when several groups are nested.
      const inverse = SvgValue.number(String(1 / factor));
      this.attributes.set("transform", "scale(" + factor + ") " + this.attribute("transform") + " scale(" + inverse + ")");
    }
    for (const key of this.geometry) this.set(key, String(this.coordinate(key) * factor));
    for (const child of this.children) child.scale(factor);
  }

  clone(): Shape {
    const copy = this.blank();
    copy.attributes = new Map(this.attributes);
    return copy;
  }

  get position(): string | undefined {
    if (!this.horizontal.length || this.attribute("transform")) return undefined;
    return "(" + this.coordinate(this.horizontal[0]!) + "," + this.coordinate(this.vertical[0]!) + ")";
  }

  protected geometrySummary(): string {
    return this.geometry.map(key => {
      const short = key === "width" ? "w" : key === "height" ? "h" : key;
      return short + "=" + this.coordinate(key);
    }).join(" ");
  }

  get summary(): string {
    return [this.label, this.geometrySummary(), this.styles()].filter(Boolean).join("  ");
  }

  private styles(): string {
    return [...this.attributes].filter(([key]) => !this.geometry.includes(key))
      .map(([key, value]) => key + "=" + value).join(" ");
  }

  details(parent: string): string {
    const geometry = this.geometry.map(key => key + "=" + this.coordinate(key)).join(" ");
    return [this.label + "  parent=" + parent, ...[geometry, this.styles()].filter(Boolean)
      .map(line => "  " + line)].join("\n");
  }
}
