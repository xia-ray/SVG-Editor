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

The [architecture diagram](asset/architecture.d2) and
[class diagram](asset/class_diagram.d2) show the parsing, command, execution, graph and document boundaries.
A [PlantUML component diagram](asset/architecture.puml) is also supplied to
meet the assignment's diagram-format requirement.

![Architecture](asset/architecture.svg)

![Classes](asset/class_diagram.svg)

| Directory      | Responsibility                                                                      | Allowed project dependencies                    |
| -------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------- |
| `src/Cli`      | Stream-owning Cli class; private parser mapping, concrete action construction, help | Command, Action, Graph                          |
| `src/Command`  | Executable commands; lifecycle creation and ActionCommand delegation                | Session, Graph, Document, Action interface only |
| `src/Session`  | History for one fixed concrete Graph/Document pair                                  | Graph, Document, Action contract                |
| `src/Action`   | Action interface, editor operations and command-specific inverses                   | Session, Graph, Document                        |
| `src/Graph`    | Canvas, ordered ID tree, typed configs/attributes, XML caches                       | Graph only                                      |
| `src/Document` | Backing document/path, injected storage, SVG codec and file operations              | Graph                                           |
| `src/main.ts`  | Request commands, execute them, and retain the current session                      | Cli, Session, Document storage                  |

**Cli owns interaction:** `new Cli(input, output)` owns readline, prompting,
output, help and parsing. `await cli.nextCommand()` skips comments, help and
malformed input until it can return a Command, or returns null at EOF. The lexer
and parser remain function APIs. The command map is private to `parseCommand.ts`;
callers cannot supply or inspect the map. The parser constructs concrete actions
and wraps them in SessionCommand. Cli and the parser have no storage dependency.

**Main owns execution:** main repeatedly calls `cli.nextCommand()`, executes the
returned command with its current nullable Session and DocumentStore, and prints the results.
The optional storage parameter on main defaults to SVG file operations and supports test substitutes.
It changes that reference only after success. Cli does not execute commands or
own a session; main does not know command names or construct actions.

**Commands execute:** `Command.Execute(session: Session | null, storage: DocumentStore)` returns the
next Session and output messages. InitCommand creates a new Graph, Document and
Session. ReadCommand validates a file and then creates a new Session. Neither
operation acts on the previous session. Abstract ActionCommand holds an Action
interface and calls `session.Execute(action)` after checking for null.
SessionCommand is its concrete wrapper. Command imports no concrete action
classes; the parser owns that construction.

**Concrete Session:** Session receives a Graph and Document in its constructor
and retains readonly references for its lifetime. There are no session type
parameters, specialization aliases or generic context layers. Action.Execute
accepts Session directly; Session consumes the Action/ReversibleAction contract.
Those cross-references use type imports, except for the inverse-capability check.
Edits mutate the same graph. Successful saves may update the backing Document's
path but never replace either resource or the Session.

**Help belongs to Cli:** `parseCommand` recognizes `help`, emits syntax through
the supplied output function, and returns no command. Help works before init
and cannot alter history. There is no HelpCommand or HelpAction.

**Command pattern and undo:** actions expose `Execute(context)`; editing actions
also implement `Revert(context)`. Session's history cursor points to the next
entry to redo. Undo calls `Revert`; redo calls `Execute` again. Actions retain
only inverse data such as previous attributes, geometry, placements or detached
subtrees. No graph snapshots are used. Geometry restoration preserves original
numbers instead of subtracting/dividing, avoiding floating-point inverse drift.

**Composite:** Group and the five leaf shape classes inherit SvgShape. Groups
resolve ordered child IDs through their graph and delegate validated movement
and scaling recursively. Graph owns the ID map and root IDs; structural methods
preserve uniqueness, sibling order and an acyclic tree. Group styles use normal
SVG inheritance. Each shape owns an authoritative ShapeConfig and a persistent
XmlElement. Configs compose immutable ShapeAttr objects: NumberAttr holds numeric
geometry or stroke width; StringAttr holds fill, stroke or text. CircleConfig,
EllipseConfig, RectConfig, LineConfig, TextConfig and GroupConfig expose named
attributes instead of positional string parameters.

**Typed inputs and partial updates:** the CLI converts shape arguments into configs
and set arguments into ShapeAttrs. SVG import performs the equivalent conversion
at the XML boundary. Null attribute values mean unspecified: creation resolves
geometry to zero and text to an empty string, while styles remain absent. CLI
creation still requires all geometry/text arguments. SetAction accepts an attribute
list (including a partial config's attributes), validates the complete result before
mutation, and skips null inputs. It retains the previous attributes for Revert;
explicit restoration can remove a style that was originally absent. Numeric undo
values never make a round trip through strings.

**Incremental serialization:** XmlElement owns a monotonically increasing revision
and a serializedRevision for its cached subtree output. Shape edits update their
persistent XML node and invalidate ancestor caches. Structural edits synchronize
XML children from Graph's ordered IDs; reparenting invalidates both ancestor paths.
Unchanged sibling subtrees keep their caches. Cached output uses relative indentation,
so moving a subtree to another depth does not require re-serializing its contents.
Undo and redo use the same mutation paths. Graph also retains its root XML element,
so repeated saves without edits do not traverse the shape tree.

Saving still writes a complete SVG through a sibling temporary file and atomic
rename. The optimization avoids regenerating unchanged XML; it does not patch
byte ranges in the existing file or preserve original imported whitespace. A failed
write can reuse valid serialization caches on retry without marking the file saved.

**Stateless boundaries:** lexer/parser, shape factory, SVG codec and file I/O
have function APIs. Classes own actual state or polymorphic behavior. The parser privately owns command definitions and performs command-name lookup. The shape
factory owns the single shape-name/schema mapping and constructs shapes from typed
configs. The CLI reads that schema but parses command-line strings itself; only typed
configs and attributes enter actions. SVG import decodes its own external syntax
using the same schema. Command dispatch and the shape mapping are **pending
provider-registry refactoring** if plugins become a requirement.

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

Phase 1 includes `rect`, `circle`, `ellipse`, `line`, `text`, and `g`, and all
specified commands. `box` and other shape types report the required unknown
shape error. Plugin discovery and composite plugin types are deferred.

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

Future GUI or agent input can execute commands through the same nullable-session contract. Future
shape providers would replace the centralized factory; future command plugins
would replace the command table. A different file format can replace the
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

## Consistency check

The source modules match the revised diagrams; concrete shapes and SvgShape live
in `src/Graph/Shape/`. Command and Session may
import the Action contract but never concrete action classes. Concrete action
construction is private to the parser. Cli.nextCommand does not execute commands;
main owns the current session. Session uses concrete Graph and Document types,
with no remaining generic context/operation plumbing. Boundary tests enforce the
import rules. Shared inverse behavior remains in GeometryAction and OrderAction.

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

The assignment's remote push and `final` tag remain submission steps; the
implementation does not create a final tag automatically.
