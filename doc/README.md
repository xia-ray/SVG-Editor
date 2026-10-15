# CLI SVG Editor

## Run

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

## Architecture

The [architecture diagram](asset/architecture.d2) and
[class diagram](asset/class_diagram.d2) show four architectural boundaries.
A [PlantUML component diagram](asset/architecture.puml) is also supplied to
meet the assignment's diagram-format requirement.

![Architecture](asset/architecture.svg)

![Classes](asset/class_diagram.svg)

| Directory | Responsibility | Allowed project dependencies |
| --- | --- | --- |
| `src/cli` | Input tokenization, command dispatch, REPL, output and error formatting | Application |
| `src/application` | Session, command execution, history policy, command-specific inverses | Domain, persistence |
| `src/domain` | Canvas, ID lookup, ordered tree edges, shape behavior and validation | Domain only |
| `src/persistence` | Filesystem access and SVG parsing/serialization | Domain |
| `src/main.ts` | Start the CLI | CLI |

**Command:** every command implements `Action.Execute(session)`. Editing
actions also implement `Revert(session)`. Session owns the history list and
a cursor pointing at the next action to redo. Undo calls `Revert`; redo
calls the same action's `Execute` again. There are no document snapshots.
Actions retain only their undo information: previous attributes/geometry,
parent IDs and indices, or removed subtree objects. Geometry undo restores
prior numbers rather than dividing/subtracting, preventing floating-point drift.

**Composite:** `Group` and the five leaf shape classes inherit `SvgShape`.
Group movement and scaling resolve ordered child IDs through their owning
document and delegate recursively. Shapes validate their geometry and `set`
attributes; actions do not switch on shape types. Group styling stays on
the group and uses normal SVG inheritance.

**Factory:** `ShapeFactory` is the single shape-name dispatch location for
both CLI creation and SVG import. `CommandParser` is the single command-name
dispatch location. Both are explicitly **pending refactoring** into provider
registries if plugin support becomes a requirement.

Document owns the shape map and ordered root IDs. Shapes own immutable IDs,
parent IDs and encapsulated geometry; groups own ordered child IDs. Structural
operations go through Document to maintain unique IDs, parent links and an
acyclic tree. File contents are generated only on save; the model has no
file-line pointers or filesystem dependency. `XmlElement` is a domain-owned
serialization value, not a dependency on the XML parser.

## Behavioral decisions

- Successful `init`, `read`, `save`, and canvas resize clear history and block
  undo/redo with the required I/O-command error. The next successful edit
  unblocks history. Display commands and failures preserve history and redo.
- `init` and `read` replace the active document within Session. `save` retains
  it. An explicit successful save remembers its path; parameterless save uses
  the remembered path. A new document has no path until saved.
- Same-parent grouping inserts the new group at the first selected sibling's
  position. Mixed-parent grouping appends it to the document root. Members
  retain their document traversal order, independently of argument order.
  Undo restores every original parent and sibling position.
- `front` moves to the end of the sibling list, where SVG paints last;
  `back` moves to the beginning. `ungroup` rejects top-level groups as required.
- Validate before mutation. Group geometry operations validate every descendant
  before updating any of them. Read builds a temporary document and reserves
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

Future GUI or agent input can create the same actions and use Session. Future
shape providers would replace the centralized factory; future command plugins
would replace the command table. A different file format can replace the
storage/codec boundary. Interfaces for arbitrary storage providers and a
separate history manager were not added because the current scope does not
need them.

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

## Consistency check

The implemented directories match the four diagram boundaries. Shared geometry
and ordering behavior is factored into `GeometryAction` and `OrderAction`;
concrete actions remain separate classes/files. Helpers such as `Lexer`,
`Values`, `Placement`, and `RemovedSubtree` refine the schematic class diagram.
The import-boundary test checks all source imports against the dependency table.
Document and shapes do not import application, CLI, filesystem, or XML-parser code.

## Quality assurance

```sh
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
invokes `Execute`, without replacing the active document.

The assignment's remote push and `final` tag remain submission steps; the
implementation does not create a final tag automatically.

