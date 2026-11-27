# SVG Tools for VSCode

This is a separate extension package, not part of the CLI runtime or CLI metrics.

1. Run `npm install` and `npm run build` in this directory.
2. Open this directory as a VSCode workspace and press F5 (Run SVG Tools).
3. In the Extension Development Host, open the examples directory. Check that
   outline.svg has a `[]` Explorer badge and a directory named folder.svg does not.
4. Open outline.svg as text and expand the native Outline. Select rect#start to
   navigate to line 3. The unnamed text element appears as text.
5. Add/remove nested elements and check updates. Temporarily remove a closing tag;
   the outline may clear, and should recover when the XML is repaired.

Before the demonstration, compare native Outline navigation/refresh behavior in
an existing supported file. Capture actual badge/navigation screenshots from the
development host for the assignment; supplied requirement screenshots are references,
not evidence that this implementation has been run in VSCode.

VSCode owns the Explorer/Outline UI and invokes registered providers. The symbol
provider adapts syntax nodes and source ranges into DocumentSymbol objects. File
decoration augments UI through a provider rather than wrapping a file object with
the same interface as a classic Decorator. Neither provider changes source files.

The CLI SVG decoder is intentionally not reused: it assigns IDs, limits supported
shapes and does not retain source ranges. The syntax parser accepts unnamed and
arbitrary nested SVG elements, preserves source offsets and tolerates invalid XML
by returning no symbols. Root tests exercise its parsing independently of VSCode.

Interactive VSCode behavior and screenshots still require a development-host run.
