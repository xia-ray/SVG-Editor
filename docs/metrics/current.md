# CLI 重构指标

生产源码指纹 037e247309d2022a。仅统计 Git 树中的生产 TypeScript 文件。物理行含空行和注释；圈复杂度为有实现的函数数量加分支、循环、catch、case、条件表达式和短路运算符数量。VS Code 单列。

| 范围 | final 行/复杂度 | final-codex 行/复杂度 | 当前 行/复杂度 | 复杂度增量对 final / final-codex |
| --- | ---: | ---: | ---: | ---: |
| 内核 | 1688 / 440 | 783 / 255 | 845 / 282 | -158 / 27 |
| 装配处 | 396 / 103 | 44 / 17 | 147 / 51 | -52 / 34 |
| 插件 | 0 / 0 | 0 / 0 | 362 / 124 | 124 / 124 |
| CLI 合计 | 2084 / 543 | 827 / 272 | 1354 / 457 | -86 / 185 |
| VS Code | 0 / 0 | 0 / 0 | 66 / 14 | 14 / 14 |

| 文件 | 分类 | 职责（模块 / 组件） | 行 | 复杂度 |
| --- | --- | --- | ---: | ---: |
| extension/src/Outline.ts | VS Code | 编辑器扩展 / Outline | 28 | 7 |
| extension/src/SvgBadge.ts | VS Code | 编辑器扩展 / SvgBadge | 12 | 4 |
| extension/src/SvgSymbols.ts | VS Code | 编辑器扩展 / SvgSymbols | 16 | 2 |
| extension/src/extension.ts | VS Code | 编辑器扩展 / extension | 10 | 1 |
| plugins/base/BuiltinCommand.ts | 插件 | Phase 1 内置命令和图形注册 / BuiltinCommand | 8 | 1 |
| plugins/base/Edits.ts | 插件 | Phase 1 内置命令和图形注册 / Edits | 68 | 22 |
| plugins/base/StandardShape.ts | 插件 | Phase 1 内置命令和图形注册 / StandardShape | 20 | 10 |
| plugins/base/index.ts | 插件 | Phase 1 内置命令和图形注册 / index | 46 | 24 |
| plugins/box/Box.ts | 插件 | 带标题矩形及属性与类型标签 / Box | 29 | 12 |
| plugins/box/BoxAttributes.ts | 插件 | 带标题矩形及属性与类型标签 / BoxAttributes | 22 | 8 |
| plugins/box/BoxLabel.ts | 插件 | 带标题矩形及属性与类型标签 / BoxLabel | 7 | 2 |
| plugins/box/BoxProvider.ts | 插件 | 带标题矩形及属性与类型标签 / BoxProvider | 35 | 5 |
| plugins/box/index.ts | 插件 | 带标题矩形及属性与类型标签 / index | 12 | 1 |
| plugins/dir/Dir.ts | 插件 | 目录列表与文件系统适配 / Dir | 21 | 12 |
| plugins/dir/Directory.ts | 插件 | 目录列表与文件系统适配 / Directory | 5 | 0 |
| plugins/dir/NodeDirectory.ts | 插件 | 目录列表与文件系统适配 / NodeDirectory | 11 | 3 |
| plugins/dir/index.ts | 插件 | 目录列表与文件系统适配 / index | 4 | 1 |
| plugins/stats/Stats.ts | 插件 | 图形统计 / Stats | 25 | 5 |
| plugins/stats/index.ts | 插件 | 图形统计 / index | 3 | 1 |
| plugins/tree-star/ModifiedStar.ts | 插件 | 与保存点比较的树标签 / ModifiedStar | 43 | 16 |
| plugins/tree-star/index.ts | 插件 | 与保存点比较的树标签 / index | 3 | 1 |
| src/api/Registry.ts | 内核 | 公共扩展接口与注册服务 / Registry | 77 | 42 |
| src/api/contracts.ts | 内核 | 公共扩展接口与注册服务 / contracts | 57 | 0 |
| src/api/index.ts | 内核 | 公共扩展接口与注册服务 / index | 11 | 0 |
| src/cli/Tokenizer.ts | 装配处 | 命令行入口与分词 / Tokenizer | 26 | 13 |
| src/cli/main.ts | 装配处 | 命令行入口与分词 / main | 20 | 6 |
| src/commands/EditCommand.ts | 内核 | 会话与历史 / EditCommand | 32 | 8 |
| src/commands/Editor.ts | 内核 | 会话与历史 / Editor | 118 | 38 |
| src/host/PluginLoader.ts | 装配处 | 宿主装配与加载 / PluginLoader | 60 | 27 |
| src/host/assembly.ts | 装配处 | 宿主装配与加载 / assembly | 22 | 4 |
| src/host/codePlugins.ts | 装配处 | 宿主装配与加载 / codePlugins | 19 | 1 |
| src/io/SvgCodec.ts | 内核 | SVG 文件转换与存储 / SvgCodec | 122 | 45 |
| src/io/SvgFiles.ts | 内核 | SVG 文件转换与存储 / SvgFiles | 34 | 6 |
| src/model/Circle.ts | 内核 | 图形数据与树操作 / Circle | 11 | 2 |
| src/model/Drawing.ts | 内核 | 图形数据与树操作 / Drawing | 159 | 64 |
| src/model/Ellipse.ts | 内核 | 图形数据与树操作 / Ellipse | 11 | 2 |
| src/model/Group.ts | 内核 | 图形数据与树操作 / Group | 26 | 8 |
| src/model/Line.ts | 内核 | 图形数据与树操作 / Line | 16 | 3 |
| src/model/Rect.ts | 内核 | 图形数据与树操作 / Rect | 11 | 2 |
| src/model/Shape.ts | 内核 | 图形数据与树操作 / Shape | 110 | 47 |
| src/model/SvgValue.ts | 内核 | 图形数据与树操作 / SvgValue | 20 | 8 |
| src/model/Text.ts | 内核 | 图形数据与树操作 / Text | 30 | 7 |
