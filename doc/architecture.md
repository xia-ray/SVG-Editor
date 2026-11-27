# Architecture

The Phase 2 CLI architecture described here is implemented. Source and automated
checks cover all four extension points, atomic actions, the two loading modes,
stats/dir/box and both decorators. The separate VSCode extension builds and has
syntax-parser tests; its interactive UI demonstration/screenshots remain manual.
See [requirements](phase_cli_2.md) and [running the project](README-en.md).

## Baseline architecture (Phase 1 / final tag)

The baseline flow was `Cli -> Command -> Session -> Action -> Graph / Document`.
Cli owns streams and parsing; main retains the nullable active Session. A Session
keeps one Graph/Document pair and an inverse-action history. Shapes own typed
configs and persistent, revision-cached XML nodes.

The [Phase 1 PlantUML diagram](asset/architecture.puml) preserves this implementation
view. The original D2 files and their SVG exports now show the implemented Phase 2
architecture.

The baseline extension limitations were:

- `Cli/parseCommand.ts` imports implementations and owns fixed command/help tables.
- `Graph/ShapeFactory.ts` owns fixed shape names and concrete construction branches.
- `Cli/shapeArguments.ts` rejects new attributes before an extension can handle them.
- `Graph.tree()` has no decoration hook.
- Graph recognizes containers through Group checks and inserts only empty containers.
- Session updates history after success but cannot ensure a throwing action left
  the document unchanged.
- `ShapeConfig.kind` is a closed union of the six built-in types.

## Implemented organization (Phase 2)

Keep the existing responsibility-based directories. Do not move the application
into a new `Core/Api/Builtins/Host` hierarchy merely to introduce plugins.

```text
src/
  Cli/                  # Streams, tokens, generic parser and help
  Command/              # Command contract, built-in commands and registration
  Action/               # Atomic actions, prepared changes and exact inverse data
  Session/              # Fixed resources, execution, history and notifications
  Graph/                # Model, configs, providers, container rules, tree renderer
  Document/             # Document, codec orchestration and existing SVG storage
  Extension/            # Public extension contracts, registries and public exports
  Plugin/               # Activation host, config/module loader and host adapters
  assemble.ts           # Composition root for built-ins and code-selected plugins
  main.ts               # CLI loop and active-session ownership
plugins/
  stats/                # Independent package
  dir/                  # Independent package using a directory-access interface
  shape-box/            # Box provider, attribute handler and type decorator
  modified-star/        # Stateful dirty decorator
extensions/
  svg-tools/            # Independently built VSCode extension
```

Existing concrete commands, shapes, configs and storage remain in place. Providers
and registration classes sit alongside them. Root TypeScript compilation includes
src and plugin packages; scripts/build-packages.mjs copies plugin manifests with
compiled entry points. dist/main.js preserves the executable path while compiled
modules live under dist/src and dist/plugins. No built-in implementation is
implicitly created inside the parser, shape factory or SVG decoder; their registries
are injected from assembly. Test-only baseline assembly is in test/builtins.ts.

`Extension/index.ts` is the public plugin import boundary. It exports extension
interfaces, public shape/config base classes and read-only model views, not mutable
Session internals or host assembly. Registries are instance-owned and import no
concrete plugins. This is a small public facade over the existing domain modules.

Dependency rules:

- Cli consumes registry metadata; it does not import every command or action.
- Built-in command registration owns concrete action construction. Contracts stay
  separate from this implementation module.
- Session consumes Action contracts and its existing Graph/Document resources.
- Graph/Document consume extension interfaces, never optional plugin packages.
- Plugins import only the public Extension API and their own modules.
- PluginLoader resolves modules generically; only assemble.ts imports concrete
  optional plugins for code-based assembly.
- The VSCode package does not depend on the CLI loop or Session.

The updated [D2 component diagram](asset/architecture.d2) and
[D2 class diagram](asset/class_diagram.d2) show the implemented dependencies and
contracts. Their [component SVG](asset/architecture.svg) and
[class SVG](asset/class_diagram.svg) are generated from those sources.
The [Phase 2 PlantUML diagram](asset/architecture-phase2.puml) provides the same
module-level design in the assignment's required format. The Phase 1 PlantUML
diagram remains available for before/after comparison.

## Extension inventory and actual call sites

Interfaces are exported from src/Extension/index.ts; paths below are relative to src
unless prefixed with plugins. Every implementation is a class.

| Interface                                        | Actual invocation point                                                                                                                                  | Implementations                                                                   | Disabled behavior                                                                          | Contract error                                                                                                                                      |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Command (Extension/Command.ts)                   | Cli/parseCommand.ts:parseCommand -> ExtensionRegistry.command -> definition.parse; main invokes the returned request                                     | Command/CommandDefinition; plugins/stats/StatsCommand; plugins/dir/DirCommand     | Built-ins remain; absent names produce `error: unknown command: <name>`                    | Argument errors occur before execution; invalid definitions or duplicate/reserved names reject activation                                           |
| ShapeProvider (Extension/ShapeProvider.ts)       | Action/CreateAction.ts:Execute -> ExtensionRegistry.create; Document/SvgCodec.ts:decodeSvg -> Graph/ShapeFactory.ts:shapeFromSvgElement -> provider.read | Graph/BuiltinShapeProvider instances for six types; plugins/shape-box/BoxProvider | Six built-ins remain; absent box creation reports unknown type; box import falls back to g | Graph.insertSubtree validates all IDs/policies before writes; ambiguous kind-marker matches reject import                                           |
| AttributeHandler (Extension/AttributeHandler.ts) | Action/SetAction.ts:Execute -> handles/prepare -> ChangePlanBuilder.build                                                                                | plugins/shape-box/BoxAttributes                                                   | Existing per-shape whitelist/numeric validation                                            | Multiple matches produce `error: conflicting attribute handlers: <attr>`; preparation/validation errors leave live state unchanged with no fallback |
| TreeDecorator (Extension/TreeDecorator.ts)       | Action/TreeAction.ts:Execute -> Graph/TreeRenderer.ts:render -> suffix                                                                                   | plugins/shape-box/BoxTypeLabel; plugins/modified-star/ModifiedStar                | Identical Phase 1 tree output                                                              | Non-string/multiline suffix gives `error: invalid tree decoration: <name>`; thrown errors fail the query without changing state/history             |

Registered definitions and executable invocations are distinct. Each parsed request
gets its own invocation/action state, so later commands cannot overwrite retained
inverse data. Help stays in Cli and reads registry metadata while preserving baseline
text/order. Command results permit Session or null so dir works before init.
Retain concrete Session resources rather than introducing generic context layers.

## ADR-01: Actions guarantee atomicity

**Decision:** Each action's Execute and Revert either succeeds completely or
reports failure with observable document state unchanged. Redo uses the same Execute
guarantee. Session changes history only after success; it does not repair partially
executed actions or maintain a general rollback journal.

Extend the existing validate-before-mutate approach with prepared changes:

1. Read the model through public read-only views.
2. Prepare typed replacements, placements and exact inverse data off the live
   document. Attribute handlers participate here and cannot mutate the document.
3. Validate the complete proposed result: IDs, cycles, container policies, numeric
   values and every affected child component.
4. Commit the prepared batch synchronously through encapsulated model operations.
   No plugin callbacks, parsing, async I/O or rejection-prone domain validation runs
   after live mutation starts. Prepare XML relationships with model changes so the
   XML cache cannot represent a partially applied edit.
5. Publish the action's inverse data and return success. Session then updates
   history/cursor and publishes the committed lifecycle notification.

AttributeHandler therefore exposes a read-only handles(target, attr) and a prepare
operation receiving target, attribute, value and a change-plan builder. The builder
holds proposals, not mutable Graph/Session access. Core validates the plan and
applies only supported mutation primitives. If the handler proposes the first child
update and then throws, discard the plan: no live change needs reversing.

Revert also prepares/validates restoration before committing. Redo stages new inverse
data locally and publishes it only on success. Creation prepares the entire subtree.
Retain Graph/Document identity and unaffected object references; do not serialize
and reload the document as an undo/error-recovery mechanism.

Audit commit primitives: calling existing setters that may throw halfway through is
not an atomic batch. This guarantee covers supported validation/domain/plugin
failures, not process termination or exhausted runtime memory. Isolate post-commit
observer errors and identify them as observer failures; they cannot retroactively
turn a committed edit into a failed, unapplied action.

**Reason:** A set can affect several children but must be one undo unit. Arbitrary
live plugin mutation makes that guarantee unenforceable. Prepared changes retain
inverse-based actions without a Session transaction manager. Registration staging
below is a separate concern.

**Verification:** Throw after preparing one child update, reject an invalid final
value/structural policy, and fail undo/redo preparation. Compare content, ordering,
path, dirty state, stored inverse data and history/cursor/redo before/after failure.
On success, one undo/redo restores the complete operation.

## ADR-02: Attribute dispatch and conflicts

Pass raw attribute names/values to handler selection before built-in validation.
Core must not reject label before checking handlers. A matching handler prepares
typed changes; no match uses existing per-shape attribute rules. Existing typed
action inputs may remain for internal callers.

Reject multiple matching handlers rather than silently overriding/composing them.
Preparation failure is final; never fall through to default handling. Normal rect
fill remains valid and rect label remains unknown. Box fill prepares its rectangle
update; box label prepares its text-content update.

**Reason:** Meaning depends on the target, and explicit rejection prevents
registration-order-dependent edits.

## ADR-03: Containers, creation and read-back

Introduce a public container abstraction implemented by ordinary Group and plugin
composites. Graph calls capabilities/structural validation methods rather than
checking for box or depending on concrete Group. Group can remain a built-in
domain class in its current directory.

Providers prepare detached subtrees. Validate all new IDs against each other,
existing shapes and the SVG root before attachment. Logical kind is extensible
and distinct from serialized SVG tag; remove the closed six-type assumption from
the public config/provider contract.

Box serializes as g with data-kind="box". A recognized explicitly opted-in provider.marker selects its
provider; an unavailable kind falls back to the SVG-tag provider, preserving
children/metadata. Reject ambiguous provider matches. Build a candidate graph
before replacing the Session; validate composite structure after children exist.

Choose strict rejection for malformed installed boxes. Missing/wrong-type required
children reject the entire read; duplicate IDs always reject, including fallback.
Required IDs are `<id>-rect` and `<id>-label`. Reject direct removal/reparenting of
required children; allow deleting the whole box and adding other/nested children.
Containers can reject dissolution with the required composite-ungroup error.

Box obtains primitive construction through a public provider service rather than
importing concrete Rect/Text implementations. Independent tests substitute that
service without depending on another plugin package.

**Reason:** Graph enforces general invariants while composites own component rules.
Disabling box preserves editable SVG structure through ordinary-group fallback.

## ADR-04: Tree labels and dirty semantics

Preserve Phase 1 row alignment. Append suffixes after the base row, separated by
one space, in successful registration order. No decorators means identical bytes.
BoxTypeLabel and ModifiedStar do not import or call each other.

ModifiedStar compares content with the last successful save baseline. Init/read
establish an initial clean baseline; later new nodes are marked. Propagate changes
to ancestors/root, including child order/deletion. Undo restoring baseline removes
stars; failed save leaves baseline unchanged. State belongs to decorator instances.

Expose read-only notifications after successful init/read, edit, undo/redo and save.
Supply the initial document view when attaching observers and scope subscriptions
to host/document lifecycle. Failed actions publish no changes. Monotonic XML cache
revisions are not saved-content identity.

Preserve Phase 1 save/canvas history barriers. Test save, edit, undo; do not retain
pre-save history. In the full assembly register BoxTypeLabel before ModifiedStar,
yielding `(box) *` when both apply. Both loading modes use that order.

**Reason:** Content comparison gives meaningful marks after undo. Notifications
avoid decorator-specific branches in actions.

## ADR-05: Shared activation and manifest validation

Both code/config assembly call PluginHost with the same plugin implementation,
package manifest and options. Activate against a restricted staging context;
collect registrations/subscriptions, reject duplicates within categories, compare
the four declared/registered name sets, then publish together. Missing categories
mean empty sets. Rejected activation discards all staged contributions/subscriptions;
retain earlier plugins and continue subsequent loading in order.

Use package.json contributes as the manifest in both modes. Pass options unchanged.
Close staging contexts after activation to reject delayed registration. Activation
cannot edit a live document or obtain mutable host registries.

PluginLoader handles module strings outside the framework. Relative paths resolve
from the config directory; package names use runtime rules. No plugin imports,
name maps or plugin-specific branches belong in the loader. Disabled entries skip
resolution/activation. Validate the whole config before optional activation;
invalid config starts with built-ins only.

Required diagnostics:

```text
error: plugin not found: <module>
error: plugin has no default export: <module>
error: plugin manifest mismatch: <name> (declared: ..., registered: ...)
error: plugin failed to activate: <name> (<reason>)
error: duplicate registration: <category>/<name>
error: invalid plugin config
```

Separate top-level resolution from evaluation. Existing-module evaluation or
dependency failure uses the failed-to-activate diagnostic with its reason, not the
top-level not-found diagnostic. Reject only that plugin and continue startup.

**Reason:** Partial registration cannot be allowed, and both loading modes must
validate the same actual contributions rather than trusting declarations.

## Directory adapter and statistics

DirectoryReader is a public interface; DirCommand is its client, NodeDirectoryReader
under src/Plugin is the adapter, and Node's filesystem API is the adaptee. Inject
the same adapter service in both loading modes. Cwd is independent of SVG paths.

Adapter returns direct-child names/kinds; command owns sorting/formatting. Sort
directories before files and compare names deterministically within each group.
Include dotfiles; omit the dot and parent-directory pseudoentries. Use two spaces
after markers as the normative requirement specifies. Choose [LINK] for symlinks
and [OTHER] for other special entries; put these groups after files in that order,
sort each by name, and never traverse link targets.

No document is required. Success/failure preserves cwd, content, path, dirty state,
history and I/O barriers. Empty/error output follows the requirements. Keep command
execution and adapter contracts consistent: if filesystem access is asynchronous,
main awaits execution in both assembly modes.

Stats traverses depth-first from SVG children in current order. Use container
capabilities rather than nonempty children: empty g/box still count as containers,
the root does not, and leaf-type counts retain first-appearance order.

## VSCode integration and reuse

Keep the extension separate from CLI builds/metrics. Register file decoration
for SVG files only; check resource kind so directories ending in .svg do not get
badges. Disable parent propagation and never modify files. Register a document
symbol provider for native Outline, adapting a syntax tree with source ranges to
nested symbols. Include roots, containers and leaves; use tag#id or tag, preserve
unnamed elements, update on editing, and return an empty outline for incomplete XML.

Do not directly reuse decodeSvg: it assigns IDs, limits supported elements and
loses source positions. Reuse independent XML/traversal utilities only where their
contracts fit. Graph traversal is ID-based and needs adaptation for source Outline.
Record observed native Outline behavior and real badge/navigation screenshots.

Document symbol conversion is an adapter. File decoration augments UI through a
provider; it does not wrap an object exposing the same interface as the classic
Decorator. CLI suffix decorators similarly add presentation through a common interface and
object composition. They form an ordered pipeline rather than recursively wrapping
a component implementing the same rendering interface; this distinction matters
when comparing the design with the classic Decorator pattern.

## Delivery sequence and evidence

1. Preserve final-tag transcripts and diagrams; complete VSCode observation,
   demonstrations, abnormal-input evidence and reuse analysis.
2. Introduce public contracts/registries, provider-based built-ins, atomic prepared
   actions, container policies, tree hooks and lifecycle notifications. Run Phase 1
   regression with optional plugins disabled; generate initial CLI metrics.
3. Implement shared activation/generic loading; test every required failure,
   duplicate rejection, manifest rollback and subscription cleanup.
4. Freeze framework capabilities before optional-plugin commits. Add stats/dir;
   test fake directory access and real fixed temporary directories, no-document
   operation, errors and unchanged history.
5. Add box in A/B demonstration commits without core/existing-plugin edits. Test
   derived-ID collisions, malformed import, fallback, protected children, atomic
   handler failure and one-step undo/redo. Add modified-star/coexistence tests.
6. Compare A/B transcripts byte-for-byte with equal order/options/files/cwd. Keep
   directory contents fixed and logs outside fixtures. Record the required separate
   integration diffs; verify paths exist and exclude only the new plugin package.
7. Generate file responsibilities, core/assembly/plugin LOC and complexity deltas
   from git history with a committed script in docs/metrics. Explicitly classify
   files despite shared src directories; exclude VSCode/dependencies/build outputs.
   Finalize README inventory with actual call sites, ADRs and AI-review corrections.
   Tag p2 only at completion; never move existing tags.

Automated evidence is in test/plugins.test.ts, test/compatibility.test.ts and
test/outline.test.ts, alongside the preserved Phase 1 tests. Compatibility tests
materialize final-tag source temporarily and compare output byte-for-byte; they
never alter Git refs. Code/config sessions include save/read and real fixed directory
fixtures. The generated WORKTREE metrics are provisional until a p2 commit/tag
exists. Separate integration commits/diffs, VSCode UI observation/screenshots and
remote/tag submission have not been manufactured by this implementation.
