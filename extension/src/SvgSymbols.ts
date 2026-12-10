import * as vscode from "vscode";
import { ElementRange, Outline } from "./Outline";

export class SvgSymbols implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const convert = (node: ElementRange): vscode.DocumentSymbol => {
      const start = document.positionAt(node.start);
      const range = new vscode.Range(start, document.positionAt(node.end));
      const selection = new vscode.Range(start, document.positionAt(node.nameEnd));
      const symbol = new vscode.DocumentSymbol(node.name, "", vscode.SymbolKind.Object, range, selection);
      symbol.children = node.children.map(convert);
      return symbol;
    };
    return new Outline().parse(document.getText()).map(convert);
  }
}
