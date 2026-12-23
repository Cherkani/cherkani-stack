# Solo developer release workflow

Use `develop` for day-to-day work and `master` for approved production
releases when the project uses this branch model. Check the repository's
release policy and pipeline configuration before acting.

## Development

1. Work directly on `develop`, preserving existing changes.
2. Run relevant checks and review the diff. Push only with current authorization.
3. Verify the development pipeline and environment when a push is authorized.

## Release

1. When the owner considers the release ready, select the next version on
   `develop`. Use the project's version source and check the last release tag.
2. Use `MAJOR.MINOR.PATCH`. Compatible fixes increment PATCH, compatible
   features increment MINOR and reset PATCH, and incompatible public API changes
   increment MAJOR after 1.0.0. During 0.x, document breaking changes and
   follow the project's policy for minor bumps. Versions can reach 0.1.10.
3. Prepare a develop-to-master merge request (pull request on GitHub) with the
   version, changes, verification, migration impact and rollback commit.
4. Obtain the owner's current approval for remote writes and production
   release actions. Respect required checks and branch protection.
5. The approved merge to `master` triggers the production pipeline where
   configured. Verify the exact deployed commit, health checks and canaries.
6. After successful verification and approval, create the annotated version
   tag on the verified master commit and publish the release according to
   project policy. Never move an existing release tag.

If deployment fails, record the deployed commit and follow the documented
rollback procedure. Keep development and production status explicit.
