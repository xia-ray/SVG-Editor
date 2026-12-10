// node scripts/metrics.cjs [target revision] [output file]
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { execFileSync } = require("node:child_process");
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 16e6 }).replaceAll("\r\n", "\n");
const roles = {
  api: "公共扩展接口与注册服务", model: "图形数据与树操作", commands: "会话与历史",
  io: "SVG 文件转换与存储", host: "宿主装配与加载", cli: "命令行入口与分词",
  Action: "编辑和显示动作", Command: "命令对象", Document: "文档存储与转换",
  Graph: "图形领域模型", Session: "交互会话",
  base: "Phase 1 内置命令和图形注册", stats: "图形统计", dir: "目录列表与文件系统适配",
  box: "带标题矩形及属性与类型标签", "tree-star": "与保存点比较的树标签",
};

function measure(ref) {
  const paths = git("ls-tree", "-r", "--name-only", ref).trimEnd().split("\n");
  return paths.filter(p => /^(src|plugins|extension\/src)\/.*\.ts$/.test(p)).map(file => {
    const source = git("show", ref + ":" + file);
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    let complexity = 0;
    function visit(node) {
      if (ts.isFunctionLike(node) && node.body) complexity++;
      if ([ts.SyntaxKind.IfStatement, ts.SyntaxKind.ForStatement, ts.SyntaxKind.ForOfStatement,
        ts.SyntaxKind.ForInStatement, ts.SyntaxKind.WhileStatement, ts.SyntaxKind.DoStatement,
        ts.SyntaxKind.CaseClause, ts.SyntaxKind.CatchClause, ts.SyntaxKind.ConditionalExpression].includes(node.kind)) complexity++;
      if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken,
        ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) complexity++;
      ts.forEachChild(node, visit);
    }
    visit(tree);
    const group = file.startsWith("extension/") ? "VS Code" : file.startsWith("plugins/") ? "插件" :
      /^src\/(cli\/|host\/|main\.ts)/.test(file) ? "装配处" : "内核";
    const role = group === "VS Code" ? "编辑器扩展" : roles[file.split("/")[1]] ?? "启动入口";
    return { file, group, role, loc: source.trimEnd().split("\n").length, complexity };
  });
}

const target = process.argv[2] ?? "HEAD";
const revisions = ["final", "final-codex", target];
const measuredTree = git("ls-tree", "-r", target).split("\n").filter(line => /\t(?:src|plugins|extension\/src)\/.*\.ts$/.test(line)).join("\n");
const sourceId = require("node:crypto").createHash("sha256").update(measuredTree).digest("hex").slice(0, 16);
const records = revisions.map(measure);
const lines = ["# CLI 重构指标", "", "生产源码指纹 " + sourceId + "。仅统计 Git 树中的生产 TypeScript 文件。物理行含空行和注释；圈复杂度为有实现的函数数量加分支、循环、catch、case、条件表达式和短路运算符数量。VS Code 单列。", "",
  "| 范围 | final 行/复杂度 | final-codex 行/复杂度 | 当前 行/复杂度 | 复杂度增量对 final / final-codex |",
  "| --- | ---: | ---: | ---: | ---: |"];
for (const group of ["内核", "装配处", "插件", "CLI 合计", "VS Code"]) {
  const sums = records.map(rows => rows.filter(r => group === "CLI 合计" ? r.group !== "VS Code" : r.group === group)
    .reduce(([loc, cc], r) => [loc + r.loc, cc + r.complexity], [0, 0]));
  lines.push("| " + [group, ...sums.map(s => s.join(" / ")), (sums[2][1] - sums[0][1]) + " / " + (sums[2][1] - sums[1][1])].join(" | ") + " |");
}
lines.push("", "| 文件 | 分类 | 职责（模块 / 组件） | 行 | 复杂度 |", "| --- | --- | --- | ---: | ---: |");
for (const r of records[2]) lines.push("| " + [r.file, r.group, r.role + " / " + path.basename(r.file, ".ts"), r.loc, r.complexity].join(" | ") + " |");
const dest = process.argv[3] ?? "docs/metrics/current.md";
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, lines.join("\n") + "\n");
