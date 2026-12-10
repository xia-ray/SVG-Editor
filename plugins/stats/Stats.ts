import { Command, Group, Session, Shape } from "../../src/api";

export class Stats implements Command {
  readonly name = "stats";
  readonly syntax = "stats";
  readonly min = 0;
  readonly max = 0;

  run(session: Session): string {
    const counts = new Map<string, number>();
    let total = 0, containers = 0;
    const visit = (shape: Shape): void => {
      if (shape instanceof Group) {
        containers++;
        shape.children.forEach(visit);
      } else {
        counts.set(shape.kind, (counts.get(shape.kind) ?? 0) + 1);
        total++;
      }
    };
    session.document.root.children.forEach(visit);
    return [...Array.from(counts, ([name, count]) => name + ": " + count),
      "(total " + total + ", containers " + containers + ")"].join("  ");
  }
}
