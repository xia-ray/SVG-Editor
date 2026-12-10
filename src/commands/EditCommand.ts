import { Drawing } from "../model/Drawing";

export interface Feedback {
  done: string;
  undone: string;
}

export type Edit = (drawing: Drawing, args: string[]) => Feedback;

export class EditCommand {
  private result?: { drawing: Drawing; feedback: Feedback };

  constructor(private readonly before: Drawing, private readonly operation: Edit, private readonly args: string[]) {}

  execute() {
    const drawing = this.before.clone();
    const feedback = this.operation(drawing, this.args);
    if (typeof feedback?.done !== "string" || typeof feedback.undone !== "string") throw new Error("invalid edit feedback");
    this.result = { drawing, feedback };
    return { drawing, message: feedback.done };
  }

  undo() {
    if (!this.result) throw new Error("command has not executed");
    return { drawing: this.before, message: this.result.feedback.undone };
  }

  redo() {
    if (!this.result) throw new Error("command has not executed");
    return { drawing: this.result.drawing, message: this.result.feedback.done };
  }
}
