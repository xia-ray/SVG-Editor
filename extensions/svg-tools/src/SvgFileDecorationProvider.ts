import * as vscode from 'vscode';
/** Native Explorer metadata; never rename or modify a resource. */
export class SvgFileDecorationProvider implements vscode.FileDecorationProvider {
  async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (!/\.svg$/i.test(uri.path)) return undefined;
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if (stat.type & vscode.FileType.Directory || !(stat.type & vscode.FileType.File))
        return undefined;
      const decoration = new vscode.FileDecoration('[]', 'SVG file');
      decoration.propagate = false;
      return decoration;
    } catch {
      return undefined;
    }
  }
}
