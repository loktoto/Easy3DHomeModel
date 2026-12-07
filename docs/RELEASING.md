# Publish Easy3DHome

1. Verify the revision locally with `python scripts/verify-release.py --with-browsers`, or use the exact-commit [Actions runs](https://github.com/loktoto/Easy3DHomeModel/actions). Inspect the editor screenshots and the generated checksums.
2. Deploy only `dist/site` to a Cloudflare Pages preview. Check the editor, landing pages, downloads, and missing paths. Record the current production deployment for rollback, then publish the verified revision. Confirm the full SHA in the [live version file](https://easy3dhome.pages.dev/version.json). [Cloudflare Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/).
3. Publish the matching tag and the four files from `dist/release` on GitHub. Use a new tag for each revision. The [publish workflow](../.github/workflows/publish-release.yml) automates this when hosted Actions is available. Use the same verified local artifacts and live revision when publishing directly.

`Easy3DHome.html` is the standalone editor. The offline ZIP includes the editor and its MIT license. The web ZIP is for static hosting. `SHA256SUMS` verifies all three. [GitHub Releases](https://github.com/loktoto/Easy3DHomeModel/releases).
