# CLI SVG Editor

[Chinese report](README.md) | English

## Getting Started

Requires Node.js 22 or later and npm.

```sh
npm install
npm run cli
```

The prompt is `svg>`. Enter `help` for command syntax. End input with EOF
(Ctrl+D on Unix, or Ctrl+Z then Enter on Windows). Lines beginning with `#`
are comments; double quotes preserve spaces. Inside quotes, `\"` represents
a quote and `\\` a backslash; other backslashes are preserved for file paths.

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

Open `demo.svg` in a browser to preview it. A full two-node example is in
[examples/flowchart.txt](../examples/flowchart.txt).

```powershell
Get-Content -Encoding UTF8 examples/flowchart.txt | npm run cli
```

For a compiled executable entry point:

```sh
npm run build
node dist/main.js
```

## Design Goals

### Correctness

The primary goal is to preserve a valid document and predictable editing history
through every command. The design follows a **correct-by-construction** approach:
representations and mutation APIs enforce invariants where state is created or
changed, reducing the number of invalid states that later operations must handle.
This complements runtime validation and tests; it is not a claim that TypeScript
alone proves the editor correct.

The CLI parses external strings into shape-specific ShapeConfigs and typed
ShapeAttrs before constructing actions. Shape construction resolves unspecified
geometry and validates the resulting config; partial updates validate their complete
result before committing. Graph owns structural mutations and checks ID uniqueness,
container membership and cycles before changing the tree. Group movement and scaling
validate all descendants before modifying any of them. These boundaries keep parsing,
validation and tree invariants from becoming assumptions scattered across actions.

```mermaid
flowchart LR
    Input["CLI strings"] --> Parser["CLI parser"]
    Parser --> Typed["Typed ShapeConfig / ShapeAttr"]
    Typed --> Action["Action.Execute"]
    Action --> Check{"Config and graph invariants valid?"}
    Check -->|Yes| Commit["Commit mutation"]
    Check -->|No| Reject["Report error; keep document and history"]
```

Session retains one Graph/Document pair and updates its history cursor only after
successful execution or reversal. Stateful actions retain the exact old values or
placements needed by Revert, including absent attributes, so undo does not depend on
floating-point inverse calculations. Read validates a replacement graph before
installing a new session, and save writes through a temporary file before replacing
the destination. Together, these decisions protect the current document when an
operation fails.

```mermaid
sequenceDiagram
    participant Session
    participant Action
    participant Graph
    Session->>Action: Execute(session)
    Action->>Graph: Validate and apply change
    Graph-->>Action: Success
    Note over Action: Retain exact inverse values / placements
    Action-->>Session: Success
    Note over Session: Append action; advance cursor
    Session->>Action: Revert(session) on undo
    Action->>Graph: Restore retained values / placements
    Graph-->>Action: Success
    Action-->>Session: Success
    Note over Session: Move cursor back only after success
```

### Moderate performance requirements

The performance goal is responsive editing and repeated saving for ordinary CLI
documents, with a manageable implementation. No specific document-size or latency
target has been benchmarked yet. The ID map supports direct shape lookup, and actions
retain affected values or subtrees for undo instead of copying the entire graph on
every edit. Operations that inherently affect a subtree, such as group scaling,
still visit its descendants.

**Incremental SVG serialization** avoids regenerating unchanged XML. Each shape
retains a derived XmlElement with a revision counter and cached subtree output.
Mutations invalidate the changed node and its ancestors; unaffected sibling caches
remain reusable. Graph retains the root XML node, so serialization after no edits
returns its cached output without traversing the tree. Relative indentation lets
reparented subtrees reuse their content at a different nesting depth. Undo and redo
follow the same mutation paths, preserving cache correctness.

```mermaid
flowchart TD
    Edit["Edit / undo / redo"] --> Dirty["Advance changed XML node and ancestor revisions"]
    Dirty --> Save["Save: serialize root XML node"]
    Save --> Match{"revision = serializedRevision?"}
    Match -->|Yes| Reuse["Return cached subtree output"]
    Match -->|No| Build["Serialize node; reuse clean child caches"]
    Build --> Cache["Cache output; record serializedRevision"]
    Reuse --> Write["Write complete SVG to temporary file"]
    Cache --> Write
    Write --> Rename["Rename over destination after successful write"]
```

This optimization trades memory for reduced serialization work. Changed ancestors
still assemble their subtree output, and saving still writes the complete SVG file
atomically. It therefore reduces repeated XML generation without claiming that save
time or memory usage is proportional only to the number of modified elements.

## Architecture Design

Phase 2 is implemented. The [architecture document](architecture.md) contains the
contracts, dependency rules, actual invocation locations and five ADRs.
[Architecture source](asset/architecture.d2) and
[class diagram source](asset/class_diagram.d2) generate the SVGs below.
PlantUML preserves the [Phase 1 baseline](asset/architecture.puml) and
[Phase 2 architecture](asset/architecture-phase2.puml).

![Architecture](asset/architecture.svg)

![Classes](asset/class_diagram.svg)

The existing directories remain. Cli owns streams/help and dispatches through an
injected registry. Command definitions create fresh executable requests; ordinary
editing requests delegate to Session. Session retains one concrete Graph/Document
pair, exact inverse actions, a history cursor and the existing I/O barriers.

| Directory       | Responsibility                                                                         | Dependency rule                                                                           |
| --------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| src/Cli         | Tokenization, registry-based dispatch and help                                         | Public contracts and argument utilities; no concrete command/action imports               |
| src/Command     | Invocation contract, built-in command definitions and lifecycle commands               | BuiltinCommands constructs concrete actions; generic delegation uses the Action interface |
| src/Action      | Atomic edits, prepared attribute batches and exact inverses                            | Session, Graph, Document and public extension interfaces                                  |
| src/Session     | Fixed resources, history and committed-change notifications                            | Action contracts, Graph, Document and ExtensionRegistry                                   |
| src/Graph       | Typed model, generic containers, provider-based factory, tree rendering and XML caches | Graph modules and extension contracts; factory receives its registry                      |
| src/Document    | Candidate SVG import, backing path and atomic storage                                  | Graph and injected providers                                                              |
| src/Extension   | Four extension interfaces, immutable views, registries and public plugin exports       | Public domain abstractions; no optional implementations or host loading                   |
| src/Plugin      | Shared activation, generic module/config loading and Node directory adapter            | Public contracts and Node adapters; no concrete plugin name map                           |
| src/assemble.ts | Default registration and selection of code/config assembly                             | Only composition root enumerates optional plugin packages                                 |
| plugins         | Independent stats, dir, box and dirty-star packages                                    | Extension/index.ts public API and their own modules only                                  |

Four framework-owned extension points are implemented by classes:

| Interface        | Actual call site                                                                                    | Implementations                                      | Disabled/invalid behavior                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Command          | Cli/parseCommand.ts:parseCommand -> ExtensionRegistry.command -> parse                              | Built-in CommandDefinition, StatsCommand, DirCommand | Built-ins remain; absent plugin command is unknown; invalid/duplicate definitions reject activation                     |
| ShapeProvider    | CreateAction.Execute -> ExtensionRegistry.create; SvgCodec.decodeSvg -> shapeFromSvgElement -> read | Six BuiltinShapeProvider instances; BoxProvider      | Missing box type rejects creation; marked g imports as ordinary g without box; invalid subtree/ambiguous marker rejects |
| AttributeHandler | SetAction.Execute -> handles/prepare -> ChangePlanBuilder.build                                     | BoxAttributes                                        | No match uses existing per-shape validation; multiple matches fail; handler failure never falls back                    |
| TreeDecorator    | TreeAction.Execute -> TreeRenderer.render -> suffix                                                 | BoxTypeLabel, ModifiedStar                           | Empty list preserves baseline bytes; non-string/multiline suffix or exception fails the query without mutation          |

Actions guarantee atomic Execute/Revert. Attribute handlers see frozen snapshots
and can only propose changes through ChangeBuilder. SetAction prepares every typed
replacement before committing any of them, then retains one inverse batch. A thrown
handler or invalid later proposal changes neither document nor history. Geometry
prepares all affected leaves; structural operations validate a proposed topology
and all container policies before publishing it. Session never repairs partial
mutations. Undo/redo retain exact values and original object identities.

ContainerShape supplies generic composite behavior and pure structural policies.
Box owns its required rect/text IDs and rejects their direct deletion/reparenting
and its own dissolution. Its logical kind is box, while SVG/tree tag is g. Explicit
provider markers opt into data-kind import; unrelated metadata on built-in groups
keeps Phase 1 meaning. Missing box support degrades to g; malformed installed boxes
and duplicate IDs reject the entire read.

TreeRenderer appends suffixes after baseline alignment, in registration order.
Box labels precede stars. ModifiedStar stores its baseline in instance fields,
compares exact content fingerprints, marks newly created nodes and propagates
changes to ancestors. Successful init/read/save reset the baseline; undo to saved
content clears stars. Failed save preserves the baseline. Cache revisions are
independent of content equality. Save/canvas retain the Phase 1 undo barrier.

DirCommand is the client of DirectoryReader (target interface). NodeDirectoryReader
is the adapter and Node's filesystem API is the adaptee. The command owns stable
ordering/formatting, includes hidden entries and never traverses targets. Directories
precede files, links and other entries; each group sorts by name using deterministic
string comparison. Markers are [DIR], [FILE], [LINK], [OTHER], followed by two spaces.
Dir works before init and changes no SVG/history/cwd state, including on failure.

## Plugin assembly and running Phase 2

```sh
npm run cli
npm run cli -- --config plugins.config.json
npm run cli -- --builtins-only
npm run build
node dist/main.js --config dist/plugins.config.json
```

The first two modes enable stats, dir, box and modified-star in the same order.
Builtins-only preserves Phase 1 behavior. Embedded main defaults to built-ins;
pass an explicit fourth options argument `{}` to enable code-selected plugins.

Code assembly is in src/assemble.ts. Configuration contains an ordered plugins
array of `{ "module": "...", "enabled": true, "options": ... }` entries. Disabled
entries skip resolution entirely; relative paths resolve from the configuration
directory and package names use Node resolution. Options pass unchanged to
activate. Both modes read package.json contributes lists for shapes, commands,
attributes and decorators and invoke the same PluginHost.

PluginHost stages registrations/subscriptions, rejects category/name duplicates,
compares declaration/name sets, and publishes only on success. Missing categories
mean empty lists. Failure discards that plugin, preserves prior ones and continues
startup with the exact required diagnostics. Invalid config starts with built-ins.
Module evaluation/dependency failures are distinct from missing top-level modules.
Observer errors are isolated from committed edits. There is no module-global
plugin registry or decorator state.

[Transcripts](transcript) contain commands/comments only, with the SVG fixture
stored separately. Tests compare the final-tag baseline and both loading modes.
[npm run metrics](../scripts/metrics.mjs) generates
[CLI metrics](../docs/metrics/README.md) from Git history. WORKTREE is provisional;
after submission tagging, run `npm run metrics -- final p2` for the historical report.

## VSCode extension

The independent [SVG Tools package](../extensions/svg-tools/README.md) implements
Explorer [] badges and native Outline symbols/navigation using source ranges.
It builds separately; root tests cover nested/unnamed elements, updates, exact
ranges, comments/CDATA and incomplete XML. It does not reuse the CLI decoder,
which assigns IDs, filters unsupported elements and lacks source ranges.
See its README for provider/adapter/Decorator analysis and launch instructions.
Native UI observation, refresh demonstration and real screenshots still require a
VSCode Extension Development Host run; they are not claimed by parser tests.

## Code style

Prettier defines formatting in `.prettierrc.json`:

```sh
npm run format
npm run format:check
```

Generated SVGs, build output, dependency files, the original requirements and
scratch files are excluded. Exported boundary APIs carry TSDoc comments;
implementation comments explain mutation ordering, history branching and
other non-obvious constraints.

## Behavioral decisions

- New sessions from `init` or `read` begin with empty, blocked history. Successful
  `save` and canvas resize clear and block the existing session history with the
  required I/O-command error. The next successful edit unblocks history. Display
  commands, help and failures preserve history and redo.
- `init` and `read` return a new Session; the old session and its objects remain
  untouched. `save` retains the current session, graph and document. An explicit successful save remembers its path; parameterless save uses
  the remembered path. A new document has no path until saved.
- Same-parent grouping inserts the new group at the first selected sibling's
  position. Mixed-parent grouping appends it to the document root. Members
  retain their document traversal order, independently of argument order.
  Undo restores every original parent and sibling position.
- `front` moves to the end of the sibling list, where SVG paints last;
  `back` moves to the beginning. `ungroup` rejects top-level groups as required.
- Validate before mutation. Group geometry operations validate every descendant
  before updating any of them. Read builds a temporary graph and reserves
  all explicit IDs before assigning missing IDs. Save uses a temporary file
  beside the destination and renames it after a complete write. Failed reads
  and writes do not change the session path or history policy.
- `help` is available before creating a document. `init 400` uses height 600;
  canvas resizing requires both dimensions. Canvas dimensions and scale
  factors must be positive; shape dimensions and stroke width may be zero.

## Scope and anticipated changes

Phase 2 adds optional stats/dir/box/dirty decorators through public registries.
Disabling all optional extensions retains the six Phase 1 types and existing commands.
Future providers and command packages use the same registration path.

The SVG reader handles the supported element subset, nested groups, namespaces,
text/CDATA, omitted IDs, and numeric geometry. It preserves extra attributes
(including imported `transform`, `font-size`, and `text-anchor`) and root
`viewBox` for round trips. Edits operate on local geometry; transforms remain
unchanged, and reparenting does not compensate for inherited transforms or
styles. General SVG elements such as `path`, `defs`, and `tspan`, external
entities/DOCTYPE, and percentage geometry are outside this phase. Unsupported
elements or malformed input fail the read rather than partially replacing
the current document. Formatting, comments and original XML prefixes are
not preserved.

Future GUI or agent input can execute commands through the same nullable-session contract.
Shape providers and command plugins now use the public registries. A different file format can replace the
storage/codec boundary. A small injected document-store interface isolates file operations; a separate
history-manager class is unnecessary while Session remains focused on lifecycle
and history.

Real-time SVG updating through file on disk or local web port.

## Process and revisions

1. The initial design linked graph nodes to file lines. Review identified
   synchronization and ordering problems, so the implementation uses one
   authoritative document and serializes it on demand.
2. IDs were retained for tree edges, with ordered children and a document-owned
   ID map. Session owns the active document, file path and history cursor.
3. The requirements explicitly prohibit undo/redo after document commands;
   this became a history policy separate from whether a command is an Action.
4. Architectural boundaries were added to both diagrams before implementation.
5. The initial undo proposal used snapshots. At the user's request this was
   replaced by concrete `Execute`/`Revert` implementations and action-specific
   inverse data. The diagrams were updated to match.
6. The user's first `changes.tmp` review requested function APIs, descriptive
   module names and better separation. Prettier and boundary documentation were
   added. The first interpretation used inert command values plus a conversion
   adapter, which did not match the intended command execution model.
7. The revised `changes.tmp` clarified that commands execute against nullable
   sessions, init creates a session, resources are fixed per session, and help
   is handled in Cli. The adapter layers and Init/Read/Help actions were removed.
   Main now owns the actual loop and active-session reference. Tests verify old
   sessions remain intact when init/read succeed or fail.

8. The next review clarified that a stream-owning Cli class is useful, the
   command map should be private to the parser, and generic Session plumbing
   added unnecessary complexity. After asking the user, the agreed design uses
   concrete Graph/Document types, Cli.nextCommand(), an Action field typed by
   the Action interface, and concrete action construction in the parser.

9. Storage injection moved from Cli/parser constructors to Command.Execute. The
   parser now has no file I/O dependency.
10. Raw shape arguments were replaced with nullable typed configs composed of
    ShapeAttrs. Stateful actions retain only changed values, including absent styles.
    Persistent XmlElements cache serialization by revision and invalidate ancestors
    after edits, structural changes, undo and redo.
11. Shape classes moved into Graph/Shape. ShapeAttr, NumberAttr and StringAttr each
    have their own file. CLI parsing remains at the boundary; a shared factory-owned
    schema removes duplicate shape-name dispatch without forwarding CLI arguments.
12. Tree output now aligns compact geometry summaries, including rectangle w/h,
    text coordinate pairs and line endpoints. Show separates full geometry and
    styles onto indented lines. Regression tests cover both formats.
13. Phase 2 review retained registry-based extension but adopted the user's correction
    that actions own atomicity without a Session-level rollback journal. Handlers
    prepare changes without mutating the live document. The Core/Builtins/Host
    reorganization was withdrawn in favor of existing directories with small
    extension/assembly additions. These decisions are now implemented and tested.

## Consistency check

The diagrams now describe Phase 2. Parser/factory/decoder receive registries from
assembly rather than importing concrete implementations. Only BuiltinCommands
constructs built-in actions; Session and generic command delegation consume Action
contracts. Independent plugins import only Extension/index.ts. Import-boundary tests
and the final-tag transcript test enforce these changes and preserved behavior.

## Quality assurance

```sh
npm run format:check
npm run check
npm test
npm run build
```

The tests cover every command family, all six shape types, nested composites,
exact structural undo/redo, long edit sequences with tree-invariant checks,
floating-point restoration, failed-edit atomicity, cursor branching, I/O barriers,
failed persistence, SVG escaping and round trips, ID allocation collisions,
streamed CLI execution, the required Unicode flowchart example, and architectural
dependency rules. A probe action verifies that undo invokes `Revert` and redo
invokes `Execute`, without replacing the active document. Additional tests verify
executable commands, CLI-only help, new-session initialization/read, fixed
graph/document identities, injected storage and buffered Cli.nextCommand input.

Remote submission, separate integration-commit evidence, the final `p2` tag and
VSCode screenshots remain submission steps. No existing tag is moved automatically.
