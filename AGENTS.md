# DevDesk build workflow

Follow this order for every build.
1. Check branches and historical pull requests. Create the next consecutive build-N branch directly from the latest main commit. Never base it on another build or commit directly to main.
2. Commit each feature separately with a descriptive message. Include regression tests and run pre-PR checks for UI, interactions, signal transmission, data integrity, security, responsiveness and performance. Record results and gaps.
3. Review the changes before opening the PR. Record findings and fixes, then rerun affected tests.
4. Create or reference GitHub issues for feedback. Leave them open until the owner decides which to close or carry forward. Avoid automatic closing keywords.
5. Open a PR from build-N to main. Never merge, enable auto-merge, delete branches or deploy without a separate request.
6. Verify the PR base and head, rerun checks against the submitted revision, add post-PR regression cases and record review and results on the PR. Distinguish local checks from remote CI.
