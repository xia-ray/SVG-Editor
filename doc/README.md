# Phase 1 · SVG 命令行编辑器

## Phase 2 · VS Code 扩展

在仓库根目录执行 `npm ci` 和 `npm run build:extension`，用 VS Code 打开仓库，按 F5 启动 “SVG Explorer and Outline”。也可运行 `code --extensionDevelopmentPath="<extension 的绝对路径>" extension/examples`。选择 example.svg，遇到图片预览时使用 **Reopen Editor With → Text Editor**。点击 Explorer 的 Outline 中的 `rect#start` 可定位至第 3 行。在文本编辑器中修改 id，大纲随下一次符号请求更新。

![SVG 文件角标](images/vscode-svg-badge.png)
![原生大纲定位到第 3 行](images/vscode-svg-outline.png)

演示脚本先打开 reference/outline.json 观察内置 JSON 大纲，再切换到 SVG。VS Code 维护 Explorer、Outline 和文本编辑器，决定何时请求装饰和符号，并负责导航。扩展在 activate 中注册两个 provider，订阅随宿主退出释放。SvgBadge 将 URI 和文件类型适配为 FileDecoration，宿主把装饰叠加到已有资源行。它与经典 Decorator 都通过组合增加显示信息，但这里没有包装具有相同接口的资源对象；provider 是宿主回调。SvgSymbols 将 XML 解析事件的 UTF-16 偏移适配为 DocumentSymbol、Range 和子节点，宿主据此导航。[VS Code 源码导航与符号](https://code.visualstudio.com/docs/editing/editingevolved)

复用评估：沿用 Phase 1 的 saxes 解析依赖。CLI 模型会补 id，只接受已知图形，并丢弃源位置；大纲应保留匿名元素、未知标签和当前缓冲区的源码范围。扩展独立构建轻量符号树，解析失败返回空列表。用 `npm test` 覆盖嵌套、匿名、多行、编辑更新和未完成 XML；`node scripts/capture-vscode.cjs "<Code 可执行文件>"` 在独立配置中复现两张真实截图。

## 运行

在工程根目录使用 Node.js 22 或更高版本执行以下命令。进入 `svg>` 后，输入 `help` 查看语法。CLI 也能从标准输入逐行回放脚本。

```sh
npm ci
npm run cli
```

```text
init 400 200
create g flow
create rect start 30 70 120 60 #4a90d9 in flow
create text label 50 105 "开始" in flow
tree
save flow.svg
```

用浏览器打开生成的 `flow.svg` 即可预览。读入文件后，`save` 默认写回读入路径，`save <路径>` 可另存副本。新建文档第一次显式保存时建立默认路径。

## 架构方案

| 目录 | 职责 |
| --- | --- |
| `src/model` | 画布、图形、属性约束、树的父子关系与绘制顺序 |
| `src/commands` | 编辑会话、命令分发、撤销重做和命令反馈 |
| `src/io` | SVG 与模型间的转换及文件读写 |
| `src/cli` | 逐行读取、引号分词、提示符和错误输出 |

```plantuml
@startuml
package "cli" as CLI
package "commands" as Commands
package "io" as IO
package "model" as Model
CLI --> Commands
Commands --> Model
Commands --> IO
IO --> Model
@enduml
```

**依赖方向。** CLI 只调用命令层。命令层编排模型与文件操作。IO 依赖模型以构建和遍历 SVG 树。模型只处理内存数据，不引用上层，也不读写文件。这使同一组编辑命令可以由交互输入和脚本回放。

**设计模式。** Command 把一次编辑封装为一个可执行、可撤销和可重做的对象，历史记录以完整命令为单位。Composite 让容器和叶子共享图形接口，组的几何操作通过子节点递归。图形工厂负责把类型名解析为具体类。命令名分发和图形类型工厂是两处按名字分派的待重构点。

**变化点。**

- 新增图形类型时扩展图形类和工厂。本阶段只内置六种类型，插件注册机制留给后续阶段。
- GUI 或其他输入端可调用命令层，沿用同一套模型校验与历史记录。
- 文档变大后可将编辑前后的整树快照改成局部逆操作。当前选择快照，以准确恢复跨容器编辑的顺序和属性。
- SVG 文件格式相关的解析与转义集中在 IO 层。下一阶段的复合图形可以在此接入其读回语义。

## 过程记录

1. 从仅有需求文档的 `codex` 分支开始，先把依赖图与职责写入本文件，再实现图形模型。规格要求保留被选图形的相对顺序，且允许跨父容器分组。对于规格未指定的放置位置，`Drawing.group` 选择最近公共父容器中最早被选分支的位置。子节点按原树的绘制顺序排列，即使用户倒序输入 ID。
2. 实现 Command 时，考虑到一次递归缩放可能在后面的子图形上发生数值溢出，`EditCommand.execute` 先修改副本，成功后会话才替换当前文档并更新历史。测试让第二个子图形溢出，检查第一个子图形的坐标和上一个撤销单元都能保留。
3. 外部 SVG 的第一个匿名矩形可能出现在显式命名的 `rect1` 之前。解析器先收集整份文件的显式 ID，再按文档顺序补名。用这个次序的输入验证首个匿名矩形得到 `rect2`，再次读回时不会重复警告。
4. 接通实际 REPL 后，直接回放需求中的两段命令。另加文件测试区分成功另存、失败读写与无参数保存，从而明确保存副本后仍可写回原始读入路径。

## 一致性自查

| 检查 | 实现与核对结果 |
| --- | --- |
| 模块划分 | 四个生产代码目录与方案一致。`test` 存放验收与回归测试。`SvgCodec` 处理内存转换，`SvgFiles` 负责磁盘，两者同属 IO。 |
| 依赖方向 | 检查了 `src` 中所有 import。CLI 入口导入 `Editor`；命令层使用 `Drawing`、`ShapeFactory` 和 `SvgFiles`；IO 使用模型；模型引用均在本目录内。实际依赖与图一致。 |
| 模式落地 | `Editor` 按命令名查表，`ShapeFactory` 按类型名构造。`Group.children` 为递归移动、缩放和显示提供统一入口。`EditCommand` 保存一次操作前后的文档，undo/redo 在两个历史栈之间移动同一个命令对象。 |

## 质量保证

在工程根目录运行 `npm test`。该命令先进行严格的 TypeScript 编译，再执行 Node 测试。第三方包的声明文件跳过内部类型检查，以兼容 saxes 6 的泛型声明；项目源码仍启用严格检查。

- 进程级测试将规格第 6 节与第 6.1 节版本 A 的命令送入真实 CLI，逐条比对反馈，允许树的列间距差异和连线额外显示的描边属性。随后解析保存的文件，检查图形数量。
- 模型和命令测试覆盖六种图形、属性白名单、组递归移动与缩放、分组与提升、同级顺序、删除子树及撤销重做。非法编辑后重新显示并继续撤销或重做，核对状态。
- IO 测试使用临时目录，覆盖匿名 ID 冲突、损坏的 XML、中文、实体、文本空白、额外 SVG 属性、另存和读写失败。保存时先写同目录临时文件，完整写入后再替换目标。

外部 SVG 支持本阶段六种元素。已有的文本样式、分组变换和自定义 viewBox 会随文件保存。导入遇到其他图形类型时报告错误。每个历史版本保存整棵图形树，耗用内存与各版本的元素总数成正比。
