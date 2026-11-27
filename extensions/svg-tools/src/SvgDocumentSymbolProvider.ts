import * as vscode from 'vscode';
import { SvgOutlineParser } from './SvgOutlineParser';
import type { OutlineNode } from './SvgOutlineParser';
/** Adapter from source syntax ranges to VSCode's native Outline contract. */
export class SvgDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  private readonly parser = new SvgOutlineParser();
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const convert = (node: OutlineNode): vscode.DocumentSymbol => {
      const symbol = new vscode.DocumentSymbol(
        node.name,
        '',
        vscode.SymbolKind.Object,
        new vscode.Range(document.positionAt(node.start), document.positionAt(node.end)),
        new vscode.Range(
          document.positionAt(node.selectionStart),
          document.positionAt(node.selectionEnd),
        ),
      );
      symbol.children = node.children.map(convert);
      return symbol;
    };
    return this.parser.parse(document.getText()).map(convert);
  }
}
