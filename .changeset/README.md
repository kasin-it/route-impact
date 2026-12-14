# Changesets

This folder holds one small file per change that should appear in the next release of `route-impact`. The files are consumed when a release is made.

## When you change something users will notice

```bash
npx changeset
```

Pick `patch` for a fix, `minor` for a new feature, `major` for a breaking change, and write one or two sentences for the changelog. Commit the new file in this folder together with your change.

Changes to tests, the site, the video or the examples need no changeset.

## Making a release

```bash
npm run version-packages   # applies the changesets: bumps the version, writes CHANGELOG.md
git commit -am "Release"
npm run release      # builds, tests, publishes to npm and creates the git tag
git push --follow-tags
```

Publishing asks for npm two-factor approval, so run `npm run release` in a terminal where you can open the link npm prints.
