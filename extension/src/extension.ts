import * as vscode from "vscode";
import { SvgSymbols } from "./SvgSymbols";
import { SvgBadge } from "./SvgBadge";

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerFileDecorationProvider(new SvgBadge()),
    vscode.languages.registerDocumentSymbolProvider({ pattern: "**/*.[sS][vV][gG]" }, new SvgSymbols()),
  );
}
