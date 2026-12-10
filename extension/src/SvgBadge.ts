import * as vscode from "vscode";

export class SvgBadge implements vscode.FileDecorationProvider {
  async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (!uri.path.toLowerCase().endsWith(".svg")) return;
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if (stat.type & vscode.FileType.File) return new vscode.FileDecoration("[]", "SVG file");
    } catch { /* Explorer may ask after a file has been removed. */ }
    return undefined;
  }
}
