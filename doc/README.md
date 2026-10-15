# CLI SVG 编辑器

中文报告 | [English](README-en.md)

## 快速开始

运行环境需要 Node.js 22 或更高版本，以及 npm。

```sh
npm install
npm run cli
```

命令提示符为 `svg>`，输入 `help` 可查看命令语法。通过 EOF 结束输入：
Unix 系统使用 Ctrl+D，Windows 使用 Ctrl+Z 后按 Enter。
以 `#` 开头的行是注释；双引号可以保留参数中的空格。
在引号内，`\"` 表示双引号，`\\` 表示反斜杠；其他反斜杠会被保留，以支持文件路径。

```text
init 800 600
create g scene
create rect r1 10 20 100 50 #4a90d9 in scene
create text label 20 50 "Hello SVG" in scene
move scene 30 10
undo
redo
tree
save demo.svg
```

在浏览器中打开 `demo.svg` 即可预览结果。完整的双节点流程图示例位于
[examples/flowchart.txt](../examples/flowchart.txt)。

```powershell
Get-Content -Encoding UTF8 examples/flowchart.txt | npm run cli
```

也可以先编译，再运行生成的程序入口：

```sh
npm run build
node dist/main.js
```

## 设计目标

### 正确性

首要目标是在执行每条命令时，维持有效的文档状态和可预测的编辑历史。
设计采用 **correct-by-construction（通过构造保证正确性）** 的思路：
在创建或修改状态的边界上，通过数据表示和修改接口维护不变量，
减少后续操作需要处理的非法状态。这一思路与运行时校验、测试相互补充，
并不意味着仅凭 TypeScript 类型系统就能证明编辑器完全正确。

CLI 在构造动作前，将外部字符串解析为具体图形的 ShapeConfig 和有类型的 ShapeAttr。
创建图形时，为未指定的几何属性补充默认值并校验最终配置；
部分属性更新也会先校验完整结果，再提交修改。
Graph 统一管理结构修改，在改变树结构前检查 ID 唯一性、容器归属和环。
组的移动和缩放会先校验所有后代，再修改其中任何一个节点。
这些边界让解析规则、校验规则和树结构不变量有明确的维护位置，
避免它们成为分散在各个动作中的隐含假设。

```mermaid
flowchart LR
    Input["CLI 字符串"] --> Parser["CLI 解析器"]
    Parser --> Typed["有类型的 ShapeConfig / ShapeAttr"]
    Typed --> Action["Action.Execute"]
    Action --> Check{"配置与图结构满足不变量？"}
    Check -->|是| Commit["提交修改"]
    Check -->|否| Reject["报告错误；保留文档与历史"]
```

Session 始终持有同一组 Graph/Document 引用，只有执行或撤销成功后才更新历史游标。
有状态的动作保留 Revert 所需的精确旧值或原始位置，包括属性原先不存在的情况，
因此撤销不依赖浮点运算的逆向计算。
读取文件时，先校验新图，再安装新的会话；保存时，先写入临时文件，再替换目标文件。
这些决策共同保证操作失败时当前文档得到保护。

```mermaid
sequenceDiagram
    participant Session
    participant Action
    participant Graph
    Session->>Action: Execute(session)
    Action->>Graph: 校验并应用修改
    Graph-->>Action: 成功
    Note over Action: 保留精确的旧值或原始位置
    Action-->>Session: 成功
    Note over Session: 追加动作；前移游标
    Session->>Action: 撤销时调用 Revert(session)
    Action->>Graph: 恢复保留的旧值或原始位置
    Graph-->>Action: 成功
    Action-->>Session: 成功
    Note over Session: 仅在成功后后移游标
```

### 适度的性能要求

性能目标是让常规 CLI 文档的编辑和反复保存保持流畅，同时控制实现复杂度。
目前尚未针对特定文档规模或延迟目标进行基准测试。
ID 映射支持直接查找图形；动作只保留撤销所需的受影响属性或子树，
而不是在每次编辑时复制整个图。
对于组缩放等本来就会影响整棵子树的操作，仍需遍历其后代。

**增量 SVG 序列化**用于避免重复生成未变化的 XML。
每个图形保留派生的 XmlElement，其中包含修订计数器和子树序列化缓存。
修改会使当前节点及其祖先的缓存失效，未受影响的兄弟子树仍可复用缓存。
Graph 保留根 XML 节点，因此没有新修改时再次序列化，可以直接返回根节点缓存，
无需遍历图形树。缓存使用相对缩进，使改变父节点的子树能够在新的嵌套深度下复用内容。
撤销和重做也使用相同的修改路径，从而保持缓存正确性。

```mermaid
flowchart TD
    Edit["编辑 / 撤销 / 重做"] --> Dirty["递增被修改 XML 节点及其祖先的修订号"]
    Dirty --> Save["保存：序列化根 XML 节点"]
    Save --> Match{"revision = serializedRevision？"}
    Match -->|是| Reuse["返回子树缓存"]
    Match -->|否| Build["序列化当前节点；复用未变化的子节点缓存"]
    Build --> Cache["缓存结果；记录 serializedRevision"]
    Reuse --> Write["将完整 SVG 写入临时文件"]
    Cache --> Write
    Write --> Rename["写入成功后重命名并替换目标文件"]
```

这项优化以额外内存换取更少的序列化工作。
发生变化的祖先仍需要组装其子树输出，保存仍然会原子地写入完整 SVG 文件。
因此，优化减少的是重复生成 XML 的工作，并不意味着保存时间或内存开销
只与修改的元素数量成正比。

## 架构设计

[架构图](asset/architecture.d2)和[类图](asset/class_diagram.d2)
展示了解析、命令、执行、图模型和文档之间的边界。
另外提供了 [PlantUML 组件图](asset/architecture.puml)，满足作业对图示格式的要求。

![架构图](asset/architecture.svg)

![类图](asset/class_diagram.svg)

| 目录           | 职责                                                            | 允许的项目内依赖                      |
| -------------- | --------------------------------------------------------------- | ------------------------------------- |
| `src/Cli`      | 持有输入输出流的 Cli 类；解析器私有映射、具体动作构造及帮助输出 | Command、Action、Graph                |
| `src/Command`  | 可执行命令；会话创建及 ActionCommand 委托                       | Session、Graph、Document、Action 接口 |
| `src/Session`  | 固定 Graph/Document 对的历史管理                                | Graph、Document、Action 契约          |
| `src/Action`   | 动作接口、编辑操作及各命令的逆操作                              | Session、Graph、Document              |
| `src/Graph`    | 画布、有序 ID 树、有类型的配置与属性、XML 缓存                  | 仅 Graph 内部                         |
| `src/Document` | 文档及路径、注入的存储接口、SVG 编解码和文件操作                | Graph                                 |
| `src/main.ts`  | 获取命令、执行命令并持有当前会话                                | Cli、Session、Document 存储接口及实现 |

**Cli 负责交互：** `new Cli(input, output)` 管理 readline、提示符、输出、帮助和解析。
`await cli.nextCommand()` 会跳过注释、帮助请求和格式错误的输入，直到返回一个 Command，
或者在 EOF 时返回 null。词法分析器和解析器采用函数接口。
命令映射是 `parseCommand.ts` 的私有实现，调用方不能提供或读取该映射。
解析器构造具体动作，并将其包装为 SessionCommand。Cli 和解析器都不依赖存储接口。

**Main 负责执行：** main 循环调用 `cli.nextCommand()`，将当前可空的 Session 和
DocumentStore 传给返回的命令执行，并输出结果。
main 的可选存储参数默认使用 SVG 文件操作，也支持测试替身。
只有命令成功后，main 才更新当前会话引用。Cli 不执行命令，也不持有会话；
main 不需要知道命令名称或构造具体动作。

**命令可直接执行：** `Command.Execute(session: Session | null, storage: DocumentStore)`
返回下一会话和输出消息。InitCommand 创建新的 Graph、Document 和 Session；
ReadCommand 校验文件后创建新的 Session，两者都不修改原会话。
抽象类 ActionCommand 持有 Action 接口，在检查会话非空后调用 `session.Execute(action)`。
SessionCommand 是它的具体包装类。Command 模块不导入具体动作类，具体动作由解析器构造。

**Session 使用具体类型：** Session 在构造时接收 Graph 和 Document，
并在整个生命周期中持有它们的只读引用，不再使用会话类型参数、特化别名或通用上下文层。
Action.Execute 直接接收 Session；Session 使用 Action/ReversibleAction 契约。
除检查动作是否支持逆操作外，这些相互引用都采用类型导入。
编辑始终修改同一个图。成功保存可以更新 Document 的路径，但不会替换资源对象或 Session。

**Help 属于 Cli：** `parseCommand` 识别 `help`，通过传入的输出函数打印语法，
不返回命令。Help 在 init 前也能使用，且不会改变历史。
系统不需要 HelpCommand 或 HelpAction。

**Command 模式与撤销：** 动作提供 `Execute(context)`，编辑动作还实现 `Revert(context)`。
Session 的历史游标指向下一条待重做记录。撤销调用 Revert，重做再次调用 Execute。
动作只保留旧属性、几何值、位置或已移除子树等逆操作数据，不使用图快照。
几何恢复使用原始数值，而不是通过减法或除法反推，以避免浮点误差累积。

**Composite 模式：** Group 和五种叶子图形都继承 SvgShape。
Group 通过所属 Graph 解析有序子节点 ID，并递归执行经过校验的移动和缩放。
Graph 持有 ID 映射和根节点 ID，结构操作维护唯一性、兄弟顺序和无环树结构。
组样式使用 SVG 的正常继承语义。每个图形持有作为权威状态的 ShapeConfig，
以及持久保留的派生 XmlElement。配置由不可变 ShapeAttr 组成：
NumberAttr 表示几何数值或线宽，StringAttr 表示填充、描边或文字。
CircleConfig、EllipseConfig、RectConfig、LineConfig、TextConfig 和 GroupConfig
提供具名属性，替代按位置传递的字符串参数。

**有类型的输入与部分更新：** CLI 将图形参数转换为配置，将 set 参数转换为 ShapeAttr；
SVG 导入在 XML 边界完成对应转换。属性值为 null 表示未指定：
创建时几何属性默认为零、文本默认为空字符串，样式保持缺省。
CLI 创建语法仍要求提供所有几何和文本参数。
SetAction 接收属性列表，也可以接收部分配置的属性；它先校验完整结果，
再提交修改，并跳过 null 输入。动作保留旧属性供 Revert 使用，
显式恢复可以移除原本不存在的样式。数值撤销数据不经过字符串转换。

**增量序列化：** XmlElement 持有单调递增的 revision，
以及标记子树缓存版本的 serializedRevision。
图形编辑更新已有 XML 节点，并使祖先缓存失效。
结构编辑根据 Graph 的有序 ID 同步 XML 子节点；改变父节点会使新旧祖先路径的缓存失效。
未变化的兄弟子树保留缓存。缓存输出使用相对缩进，因此调整子树深度无需重新序列化其内容。
撤销和重做走相同修改路径。Graph 还保留根 XML 元素，无修改时反复保存无需遍历图形树。

保存仍通过同目录临时文件和原子重命名写入完整 SVG。
优化避免重复生成未变化的 XML，不会原地修改文件的字节区间，也不保留导入文件的原始空白。
写入失败后，重试仍可复用有效的序列化缓存，但不会把失败操作视为已成功保存。

**无状态边界：** 词法分析、解析、图形工厂、SVG 编解码和文件 I/O 使用函数接口；
类承载实际状态或多态行为。解析器私有地持有命令定义并按名称查找命令。
图形工厂持有唯一的图形名称与参数模式映射，并根据有类型的配置构造图形。
CLI 查询该模式，但自行解析命令行字符串；进入动作层的只有有类型的配置和属性。
SVG 导入使用同一模式解析自己的外部语法。
若未来引入插件，命令分发和图形映射均为**待重构为提供者注册机制的位置**。

## 代码风格

`.prettierrc.json` 定义了 Prettier 格式规则：

```sh
npm run format
npm run format:check
```

生成的 SVG、构建产物、依赖文件、原始需求和临时文件不参与格式检查。
导出的边界 API 使用 TSDoc 注释；实现注释说明修改顺序、历史分支等不直观的约束。

## 行为决策

- `init` 或 `read` 创建的会话拥有空历史，且撤销和重做处于禁用状态。
  成功的 `save` 和画布尺寸修改会清空历史并禁用撤销、重做，返回需求规定的 I/O 命令错误。
  下一条成功的编辑命令解除禁用。显示命令、帮助和失败操作保留历史及重做分支。
- `init` 和 `read` 返回新 Session，原会话及其对象不变。
  `save` 保留当前会话、图和文档。显式指定路径且保存成功后记住该路径；无参数保存使用记住的路径。
  新文档在首次保存前没有路径。
- 同父节点分组时，新组插入所选兄弟中的第一个位置；跨父节点分组时，新组追加到文档根。
  成员保留原文档遍历顺序，不受命令参数顺序影响。撤销恢复所有原父节点及兄弟位置。
- `front` 将图形移到兄弟列表末尾，即 SVG 最后绘制的位置；`back` 移到列表开头。
  按需求，`ungroup` 拒绝解散根级容器。
- 修改前先校验。组几何操作在修改任何后代前校验全部后代。
  读取先构建临时图，并在分配缺失 ID 前保留输入中所有显式 ID。
  保存先写入目标旁的临时文件，完成后才重命名。读写失败不改变会话路径或历史策略。
- `help` 可在创建文档前使用。`init 400` 使用默认高度 600；修改画布尺寸必须同时给出宽和高。
  画布尺寸和缩放因子必须为正数；图形尺寸及线宽可以为零。

## 范围与预期变化

第一阶段实现 `rect`、`circle`、`ellipse`、`line`、`text`、`g` 及全部规定命令。
`box` 和其他类型按要求返回未知图形类型错误；插件发现和插件复合图形类型留待后续阶段。

SVG 读取器支持上述元素子集、嵌套组、命名空间、文本与 CDATA、缺失 ID 和数值几何属性。
它保留额外属性，包括导入的 `transform`、`font-size`、`text-anchor`，以及根节点的 `viewBox`，
以支持读写往返。编辑作用于局部几何，已有变换保持不变；改变父节点时不会补偿继承的变换或样式。
`path`、`defs`、`tspan` 等通用 SVG 元素、外部实体与 DOCTYPE、百分比几何值不在本阶段范围内。
不支持的元素或格式错误会导致整个读取失败，不会部分替换当前文档。
原始格式、注释和 XML 前缀不予保留。

未来的 GUI 或智能体输入可以通过同一可空会话契约执行命令。
图形提供者可以替代集中式工厂；命令插件可以替代命令表。
其他文件格式可以替换存储与编解码边界。
小型、可注入的 DocumentStore 接口隔离文件操作；只要 Session 仍聚焦于生命周期和历史，
就没有必要增加单独的历史管理类。

还可以通过磁盘文件或本地 Web 端口提供实时 SVG 更新。

## 过程与修订记录

1. 初始设计将图节点关联到文件行。评审发现同步和排序问题后，改为维护一份权威文档，按需序列化。
2. 树边仍使用 ID 表示，子节点保持有序，文档模型持有 ID 映射。Session 管理当前文档、路径和历史游标。
3. 需求明确禁止文档命令之后的撤销、重做，因此将历史策略与命令是否表现为 Action 分开处理。
4. 实现前，为两张设计图补充了架构边界。
5. 最初的撤销方案采用快照。根据用户要求，改为具体的 Execute/Revert 实现和动作专属逆操作数据，并同步更新图示。
6. 用户首次通过 `changes.tmp` 要求函数接口、清晰的模块命名和职责分离。
   因此加入 Prettier 和边界说明。第一次解释采用了不可执行的命令值及转换适配器，不符合用户期望的命令执行模型。
7. 后续 `changes.tmp` 明确：命令对可空会话执行；init 创建会话；会话资源固定；help 由 Cli 处理。
   因此移除了适配层及 Init/Read/Help 动作，由 main 持有循环和当前会话引用。
   测试验证 init/read 成功或失败都不修改原会话。
8. 下一轮评审明确：持有输入输出流的 Cli 类有价值；命令映射应是解析器私有细节；泛型 Session 增加了不必要的复杂度。
   经询问用户，最终采用具体 Graph/Document 类型、Cli.nextCommand()、以 Action 接口声明的动作字段，
   并由解析器构造具体动作。
9. 存储注入从 Cli/解析器构造参数移到 Command.Execute，解析器不再依赖文件 I/O。
10. 原始图形参数被由 ShapeAttr 组成的可空、有类型配置替代。
    有状态动作只保留发生变化的旧值，包括缺省样式。
    持久保留的 XmlElement 按修订号缓存序列化结果，在编辑、结构变化、撤销和重做后使祖先缓存失效。
11. 图形类移入 Graph/Shape。ShapeAttr、NumberAttr、StringAttr 各自独立成文件。
    CLI 解析仍留在边界；工厂持有的共享模式消除了重复的图形名称分发，无需向下传递 CLI 参数。
12. Tree 输出改为对齐的紧凑几何摘要，包括矩形的 w/h、文本坐标对和线段端点。
    Show 将完整几何属性与样式分行缩进显示。回归测试覆盖两种格式。

## 一致性自查

源代码模块与修订后的图示一致；具体图形和 SvgShape 位于 `src/Graph/Shape/`。
Command 和 Session 可以导入 Action 契约，但不能导入具体动作类。
具体动作的构造是解析器的私有职责。Cli.nextCommand 不执行命令，main 持有当前会话。
Session 使用具体 Graph 和 Document 类型，不再保留通用上下文或操作泛型层。
边界测试检查导入规则；GeometryAction 和 OrderAction 复用公共逆操作行为。

## 质量保证

```sh
npm run format:check
npm run check
npm test
npm run build
```

测试覆盖各类命令、全部六种图形、嵌套组合、精确的结构撤销与重做、带树不变量检查的长编辑序列、
浮点值恢复、失败编辑的原子性、历史分支、I/O 历史屏障、持久化失败、SVG 转义和读写往返、
ID 分配冲突、流式 CLI 执行、需求中的 Unicode 流程图示例，以及架构依赖规则。
探针动作验证撤销调用 Revert、重做调用 Execute，且不会替换当前文档。
其他测试验证可执行命令、仅由 CLI 处理的帮助、初始化与读取时创建新会话、
固定的图和文档身份、可注入存储，以及 Cli.nextCommand 对缓冲输入的处理。

作业要求的远程推送和 `final` 标签仍属于提交步骤；程序不会自动创建最终标签。
