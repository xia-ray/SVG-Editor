# SVG 编辑器 · Phase 2

## 启动与复现

需要 Node.js 22 或以上。在仓库根目录执行：

```sh
npm ci
npm run cli
npm run cli -- --config plugins.config.json
npm run cli -- --base
npm test
```

前三个 CLI 入口分别使用代码装配、配置装配和本分支 Phase 1 能力。进入 CLI 后可用 `help` 查看实际装载的命令。输入 `init`、`create box n 10 20 160 60 "开始"`、`tree`、`stats` 即可检查复合图形、类型标签、修改标记和计数；`dir` 在建画布之前也可执行。

[完整命令与输出夹具](transcript/) · [生产文件清单、行数与复杂度](../docs/metrics/current.md) · [框架里程碑指标](../docs/metrics/framework.md)

## CLI 重构与依赖

Phase 1 的模块图保存在下方「Phase 1 架构方案」。原来的 Editor 内列举命令，ShapeFactory 枚举类型。Phase 2 把这两张表移到了基础插件。宿主决定启用哪些扩展；会话、树与 XML 编解码器通过接口和注册实例完成分派。

```plantuml
@startuml
package "src/cli + src/host\n启动与装配" as host
package "plugins/base\n基础命令和六种图形提供者" as base
package "plugins/stats, dir, box, tree-star" as optional
package "src/api\n领域 API、四个接口与 Registry" as api
package "src/commands\n会话与事务" as session
package "src/io\nSVG 读写" as io
package "src/model\nDrawing、Group、Shape 等" as model
host --> base
host --> optional : 代码装配或按配置解析
host --> session
host --> api
base --> api
optional --> api
session --> api
session --> io
session --> model
io --> api
io --> model
api --> model
@enduml
```

插件只从 `src/api/index.ts` 访问公共领域类型与契约。加载器不导入插件包。每个 Editor 持有自己的 Registry、历史与保存点。六个基础 ShapeProvider 是六个 StandardShape 实例，分别组合一个具体图形构造器。新增类型可采用独立的提供者与图形子类。

### 扩展点清单

接口定义在 `src/api/contracts.ts`。下表中的异常由 REPL 加上 `error:` 前缀。所有类别在注册时检查必要回调，拒绝同类重名；清单校验见 ADR 4。

| 接口与职责 | 调用点 | 实现 | 缺省行为与契约错误 |
| --- | --- | --- | --- |
| ShapeProvider 创建、读回、验证一种图形 | `src/commands/Editor.ts · create/edit`；`src/io/SvgCodec.ts · decode` | `plugins/base/StandardShape.ts`；`plugins/box/BoxProvider.ts` | 未注册类型报 `unknown shape type`；未知复合标记按 XML 标签读回。创建结果须保留请求的 id、kind、tag，否则报 `invalid shape provider`。子树 id 冲突或 validate 异常回滚。 |
| Command 提供名字、语法、参数个数与执行逻辑 | `src/commands/Editor.ts · execute/help` | `BuiltinCommand`、`Stats`、`Dir` | 未加载则从 help 消失，执行报 `unknown command`。参数个数错误报 `usage`，返回非字符串报 `invalid command result`。查询命令只读，修改须调用 Session 的事务接口。 |
| TreeDecorator 提供一行的标签 | `src/commands/Editor.ts · tree`；`src/model/Drawing.ts · tree` 遍历根和子节点 | `BoxLabel`、`ModifiedStar` | 无命中返回空串。无装饰器时输出沿用本分支 Phase 1 的所有字节。非字符串或多行标签报 `invalid tree decoration`。 |
| AttributeHandler 选择目标属性并在草稿上执行修改 | `plugins/base/Edits.ts · set` → `src/commands/Editor.ts · handler` → `src/api/Registry.ts · handler` | `BoxAttributes` 处理 fill 与 label | 无命中沿用图形白名单，未定义属性报 `unknown attribute`。多命中报 `ambiguous attribute handlers`。处理器抛错或返回无效反馈时拒绝整次编辑。 |

### 两种装配

代码入口为 `src/host/codePlugins.ts`，向 PluginLoader.install 传入插件对象、包清单及可选 options。配置入口为 `PluginLoader.load`；文件结构见仓库根的 `plugins.config.json`：

```json
{
  "plugins": [
    { "module": "./plugins/box" },
    { "module": "./plugins/stats", "enabled": false },
    { "module": "./plugins/dir", "options": {} }
  ]
}
```

配置数组从前到后处理，省略 enabled 即启用。相对路径从配置文件所在目录解析，包名由 Node 的 createRequire 解析。插件目录提供 package.json、可加载的包入口、default 插件对象及同步 activate 方法。两种入口都把 options 原样传给 activate 的第二个参数，并通过同一个 Registry.install 提交。内置基础包先激活。无效配置只启用基础能力；单个插件加载失败时，保留成功的插件并处理后续条目。

### ADR 1 · 属性与事务

handles 接收当前草稿中的 Shape 和属性名，只作匹配。apply 通过公开的 Box.frame、Box.caption 和 Shape.set 修改部件，并返回 done/undone 反馈。多个命中在 apply 之前一律拒绝，避免改变安装顺序就改变填充色。一次 set 建立一个 EditCommand；即使修改两个部件也只有一个前后快照。执行在草稿上完成，通过反馈与子树验证才提交。异常时不替换文档，不移动撤销栈或重做栈。测试在第一次修改后注入异常，并继续 redo 和 undo 验证历史。

### ADR 2 · 复合图形与读回

Box 的直接子节点必须包含 Rect 类型的 `<id>-rect` 和 Text 类型的 `<id>-label`，允许额外子节点和嵌套 box。Drawing.add 检查整棵新增子树与现有文档的 ID。普通编辑结束前再调用提供者验证，可整体删除或移动 box；单独删除、移走或重新分组必要部件会失败。ungroup 通过组的公开策略拒绝拆解 box。

保存为带 `data-kind="box"` 的 SVG g。装有匹配提供者时自底向上构造并验证，缺少部件或类型错误拒绝整次 read。未安装时读取为普通组，同时保留标记和子图形，仍可由 SVG 阅读器显示。重复 id 在解析阶段就拒绝，原文档和历史均保留。

### ADR 3 · 保存点、祖先与标签顺序

init/read/save 成功时建立基线。ModifiedStar 实例比较当前节点的类型、属性、文本、父节点和子节点顺序；根还比较画布属性与尺寸。新增节点立即加星。子树发生变化时逐级标记祖先，因此删除最后一个子节点仍会使父节点显示变化。撤销回到保存时的内容，即使经过不同编辑命令，也会消星。缓存属于每个装饰器实例。多个非空标签按注册顺序追加；默认顺序产生 `g#n (box) *`。查询、失败编辑与失败保存不建立保存点。

### ADR 4 · 加载、校验与失败隔离

每次激活只发给插件一个临时注册上下文。待激活返回，比较 manifest.contributes 的 shapes、commands、decorators、attributes 中的类别和名称；没有声明的类别为空。全部匹配才发布。上下文随激活结束关闭，重复项拒绝当前插件。模块无法解析报 `plugin not found`，缺 default 报 `plugin has no default export`。模块求值、依赖或 activate 失败报 `plugin failed to activate`。清单不符报 `plugin manifest mismatch` 并列出声明与实收项，重名报 `duplicate registration`。配置本身无法读取、解析或条目结构错误时报 `invalid plugin config`。

### dir 的适配器与 stats 的遍历

Dir 是客户端，Directory 是目标接口（cwd、entries）。NodeDirectory 是对象适配器，将 Node 的 process.cwd 与 fs.readdirSync/Dirent 转成名称与目录标志。Dir 负责输出格式。排序先目录后文件，各组按 UTF-16 字符串序比较。隐藏项参与排序，符号链接与其他非目录项统一按 FILE 列出，不跟随链接。测试用内存替身模拟拒绝读取，再用临时目录验证真实适配器。stats 对子节点进行有序深度优先遍历，Map 保存叶子类型首次出现顺序；box 与普通组都计入容器，内部叶子照常计数。

### 过程记录与验收

| 提交 | 可核验的里程碑 |
| --- | --- |
| `f2c095d` | VS Code 扩展、真实截图、位置与异常输入测试 |
| `19a9c91` | 四个扩展点、公共领域 API、基础插件及装配；Phase 1 回归通过 |
| `1309b2b` | 独立 stats 与 dir、目录适配器、加载失败测试和首次指标 |
| `d8f0dce` | 方式 A 新增 box 包、一个独立测试，只修改已有的 codePlugins.ts |
| `cdfa58a` | 方式 B 在已安装 box 的前提下只改配置启用它 |
| `3240962` | 新增独立 modified-star，与 box 标签并存 |
| `7120970` | 补足处理器冲突、失败回滚、原始字节对照和契约错误测试 |

两次 box 接入无需更改依赖元数据。可在仓库根目录运行以下检查。先列出实际存在的目录，然后检查变更清单及排除新增插件后的差异。两条核心路径差异检查均为空。

```sh
git ls-tree -d --name-only d8f0dce:src
git ls-tree -d --name-only d8f0dce:plugins
git diff --name-status d8f0dce~1 d8f0dce
git diff d8f0dce~1 d8f0dce -- src/api src/commands src/model src/io src/host/PluginLoader.ts plugins ':(exclude)plugins/box/**'
git diff --name-status cdfa58a~1 cdfa58a
git diff cdfa58a~1 cdfa58a -- src plugins
rg -n 'import|require|switch' src/host/PluginLoader.ts
```

**基线选择。** 从 Git 归档实际运行 `final` 和本分支 Phase 1 提交 `final-codex`，保存了两份原始 stdout。`final` 属于另一实现，已有差异包括启动横线、树列间距和 move/undo 的反馈文字。禁用可选插件时本次实现逐字节匹配 `final-codex`。两个历史标签的原始差异可用 `git diff --no-index doc/transcript/final.stdout doc/transcript/final-codex.stdout` 查看。本分支交付标签按约定使用 `p2-codex`。

**测试与指标。** `npm test` 编译 CLI 和扩展后运行全部测试。三组输入覆盖 Phase 1 基础会话、box 流程图以及 stats/dir。输入和原始 stdout 分开存放。测试在同一临时目录运行两种装配，恢复会写文件的会话的初始输入；dir 会话保持目录内容固定，日志仅在内存中。对两种装配比较 stdout 字节及写出的 SVG。插件另有独立测试，对加载、历史、部件校验、保存点和失败恢复做针对性断言。指标脚本通过 Git 读取源码，用 TypeScript AST 计数。运行 `node scripts/metrics.cjs p2-codex docs/metrics/current.md` 可重新生成最终清单；VS Code、测试、第三方库和构建产物均不计入 CLI 增量。

**协作修正。** 第一版的会话回放只比较规范示例中可见的内容，对空白进行了规范化；验收时增加未经规范化的 stdout 和两个历史标签的实际对照。装配过程中也增加了在发布注册前检查必要回调、区分“找不到顶层包”和“包内依赖出错”的测试。这样一个错误包不会让用户误以为其余插件也未加载。

## Phase 2 · VS Code 扩展

在仓库根目录执行 `npm ci` 和 `npm run build:extension`，用 VS Code 打开仓库，按 F5 启动 “SVG Explorer and Outline”。也可运行 `code --extensionDevelopmentPath="<extension 的绝对路径>" extension/examples`。选择 example.svg，遇到图片预览时使用 **Reopen Editor With → Text Editor**。点击 Explorer 的 Outline 中的 `rect#start` 可定位至第 3 行。在文本编辑器中修改 id，大纲随下一次符号请求更新。

![SVG 文件角标](images/vscode-svg-badge.png)
![原生大纲定位到第 3 行](images/vscode-svg-outline.png)

演示脚本先打开 reference/outline.json 观察内置 JSON 大纲，再切换到 SVG。VS Code 维护 Explorer、Outline 和文本编辑器，决定何时请求装饰和符号，并负责导航。扩展在 activate 中注册两个 provider，订阅随宿主退出释放。SvgBadge 将 URI 和文件类型适配为 FileDecoration，宿主把装饰叠加到已有资源行。它与经典 Decorator 都通过组合增加显示信息，但这里没有包装具有相同接口的资源对象；provider 是宿主回调。SvgSymbols 将 XML 解析事件的 UTF-16 偏移适配为 DocumentSymbol、Range 和子节点，宿主据此导航。[VS Code 源码导航与符号](https://code.visualstudio.com/docs/editing/editingevolved)

复用评估：沿用 Phase 1 的 saxes 解析依赖。CLI 模型会补 id，只接受已知图形，并丢弃源位置；大纲应保留匿名元素、未知标签和当前缓冲区的源码范围。扩展独立构建轻量符号树，解析失败返回空列表。用 `npm test` 覆盖嵌套、匿名、多行、编辑更新和未完成 XML；`node scripts/capture-vscode.cjs "<Code 可执行文件>"` 在独立配置中复现两张真实截图。

## Phase 1 运行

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

## Phase 1 架构方案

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
