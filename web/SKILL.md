---
markdown: 3000.0
name: tuf-tuf-tufte-3000
description: The style guide for everything with a user interface. Load before creating or changing any web view, page, HTML, CSS, chart, form, search field, keyboard shortcut or UI text, and before writing Markdown that is rendered. Also covers installing the shared renderer and stylesheet in a project.
---

# Interfaces

- UI text is data, minimal control labels or user text quoted verbatim on explicit instruction. Add no explanatory prose: no heading that repeats what the page plainly is, no hint in a field, no link without a purpose.
- An action belongs in the control it concerns, such as subtitles in the captions menu of the player, not in a form beside it.
- `/` focuses search and is the prompt of every search field: it stands at its beginning, in place of any other placeholder. `?` lists every key the page reacts to.
- Use the components, tokens and native controls of the [contract](CONTRACT.md), and one shared component where two views do the same.
- Look at every state it can be in: empty, loading, filled, invalid, failed, narrow, by keyboard alone.
- When a view is changed, hold all of its text against these rules, not only what is new.

# Shared formatting

Use this checkout through a symlink or Git submodule. Project CSS follows its layers. The installer links both the renderer directory and this skill; it never copies either authority.

```console
ruby ../tuf-tuf-tufte-3000/install.rb /path/to/project
```

The optional second argument selects the project renderer directory; the default is `public/tuf-tuf-tufte-3000`. Installation updates the project registration and ignore entry. Use the canonical stylesheet from that linked directory.

Read [CONTRACT.md](CONTRACT.md) before changing rendered markup or Markdown; load the relevant portion of [SPECIMEN.md](SPECIMEN.md) for a specific construct and [DESIGN.md](DESIGN.md) for its rationale. Durable document-shaped content renders through `transform`; operated interfaces may contain HTML controls. Ruby consumers use the shared path gem and its Markdown and Terminal entrypoints.

Check the Markdown you write with `markdown --check`, or correct it with `markdown --fix`; [script/markdown-install](script/markdown-install) builds the checker.
