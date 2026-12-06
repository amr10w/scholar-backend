# Vendored third-party content

Each folder here is a `git subtree` of someone else's repository. Keep it
byte-for-byte as upstream: don't edit files inside it, change our adapters instead.

## silicondv/

- **Author:** Abinaya ([AbinayaS-19](https://github.com/AbinayaS-19))
- **Site:** https://silicondv.com
- **Upstream:** https://github.com/AbinayaS-19/silicondv (branch `main`)
- **Used for:** the "SiliconDV: Design Verification" bank on `/practice/silicondv`,
  read from `practice/data/problems.json` by
  `src/features/practice/silicondv.adapter.ts`. Every question carries her credit line.
- **Terms:** the upstream repo has no license file. **Do not deploy this until the
  author has given written permission** (or added a license to her repo); record
  it here when she does.

Update to her latest version:

```bash
git subtree pull --prefix=frontend/vendor/silicondv \
  https://github.com/AbinayaS-19/silicondv.git main --squash
```
