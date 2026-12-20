# Aaroh discovery sprints

[AAROH_DISCOVERY_PLAN.md](../AAROH_DISCOVERY_PLAN.md) defines phase scope, acceptance and ownership. This schedule assigns one implementation agent per listed task. The largest sprint has five task slots. An additional agent can handle integration QA in its own worktree without taking over a task branch.

| Sprint | Task slots |
| --- | --- |
| 1 | D01, D02, D03, D08 |
| 2 | D05, D06, D11, D12, D18 |
| 3 | D04, D07, D14, D15, D17 |
| 4 | D09, D10, D13 |
| 5 | D19, D20, D16 |

## Baseline and worktrees

The maintainer merges the `discovery/baseline` PR into `main`. Use a merge commit for this PR if Sprint 1 branches already contain work based on it, so their history shares the baseline with `main`. If the baseline is squash-merged instead, coordinate rebasing any active branches before review.

Record one commit for each sprint. Sprint 1's prepared branches start at `discovery/baseline`. For each later sprint, start from the same freshly fetched `origin/main` commit after the maintainer confirms the prior sprint's integration status. Use task names like `discovery/s2/d05` and one checkout per agent.

From the main checkout, this example starts one later-sprint assignment. Use the same recorded SHA for the other task branches in that sprint.

```bash
git fetch origin
baseline=$(git rev-parse origin/main)
git worktree add -b discovery/s2/d05 ../tourism-discovery-s2-d05 "$baseline"
git -C ../tourism-discovery-s2-d05 push -u origin discovery/s2/d05
```

To attach an already published branch on another machine, fetch first and create a tracking worktree. If the branch already exists locally, attach that branch directly. If a worktree already holds it, resume there.

```bash
git fetch origin
git worktree add --track -b discovery/s1/d01 ../tourism-discovery-s1-d01 origin/discovery/s1/d01
```

## Review and handoff

1. Claim the task with a draft PR against `main` when there is a checkpoint to push. List the owner, task ID, base SHA, expected paths and contract dependencies. Coordinate shared edits with the owners named in the plan.
2. Keep a current handoff in the draft PR. Include the latest pushed SHA, what works, which commands ran and their results, evidence, blockers and the next concrete step. On resume, read that handoff, compare it with Git status and log, and pick up from the latest checkpoint. Store local evidence per worktree. Attach shareable evidence to the PR if available.
3. When the branch passes task acceptance and GitHub CI, mark the PR ready. After earlier PRs merge, reconcile the task branch with current `main` and rerun affected checks before the maintainer merges it. Use separate `LINK-Dxx-Dyy` PRs for cross-phase handoffs once both ends are available. Follow the plan's sprint integration checks and release QA.
4. GitHub Actions checks alone do not enforce the merge gate. The maintainer reviews the green `checks` job, task acceptance and screenshots before merging.

## Release checks for the maintainer

GitHub merges and pushes to `main` automatically deploy to the existing Render service `tourism-app` (`srv-dchnmion74is73aec9v0`) in workspace `tea-dchbtp49v7es73ancak0`. After an authorized release, select that workspace locally and verify the deployed GitHub commit.

```bash
render workspace set tea-dchbtp49v7es73ancak0 --output text --confirm
render deploys list srv-dchnmion74is73aec9v0 --output json --confirm
```

Check the [homepage](https://tourism-app-1xve.onrender.com), [health](https://tourism-app-1xve.onrender.com/health) and [readiness](https://tourism-app-1xve.onrender.com/health/ready).
