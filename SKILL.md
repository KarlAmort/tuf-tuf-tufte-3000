---
markdown: 3000.0
name: tuf-tuf-tufte-3000
description: Install and use the shared Tufte renderer, stylesheet and Markdown contract in a consuming project.
---

# Shared formatting

Use this checkout through a symlink or Git submodule. Project CSS follows its layers. The installer links both the renderer directory and this skill; it never copies either authority.

```console
ruby ../tuf-tuf-tufte-3000/install.rb /path/to/project
```

The optional second argument selects the project renderer directory; the default is `public/tuf-tuf-tufte-3000`. Installation updates the project registration and ignore entry. Use the canonical stylesheet from that linked directory.

Read [CONTRACT.md](CONTRACT.md) before changing rendered markup or Markdown; load the relevant portion of [SPECIMEN.md](SPECIMEN.md) for a specific construct and [DESIGN.md](DESIGN.md) for its rationale. Durable document-shaped content renders through `transform`; operated interfaces may contain HTML controls. Ruby consumers use the shared path gem and its Markdown and Terminal entrypoints.

Check the Markdown you write with `markdown --check`, or correct it with `markdown --fix`; [script/markdown-install](script/markdown-install) builds the checker.
