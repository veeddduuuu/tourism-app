# Aaroh agent instructions

## Start or resume an assignment

- Read the assigned phase and ownership rules in [AAROH_DISCOVERY_PLAN.md](AAROH_DISCOVERY_PLAN.md). Use the [sprint workflow](docs/AAROH_DISCOVERY_SPRINTS.md) to find the branch, baseline and worktree. Follow any closer AGENTS.md.
- Use one branch and isolated worktree per active agent. Check status, recent commits, the PR and the task handoff before editing. Claim the task and list your expected files, shared contracts and dependencies in the PR. Preserve existing work and coordinate overlapping files with their owner.
- Ask the maintainer before deciding product behavior, changing a shared API, schema or navigation contract, adding a provider or dependency, or proceeding when a required acceptance check is materially ambiguous. Resolve reversible implementation details yourself. Record blockers and continue independent assigned work.

## Implement, verify and checkpoint

- Preserve existing behavior and stored records. Reuse working code and real data. Keep credentials and private user data out of commits, logs and evidence.
- Run the phase acceptance checks and relevant regression tests against your branch. Before marking the PR ready, pass GitHub Actions' `checks` job (typecheck, lint, tests and build). Exercise affected flows through their normal entry points, including applicable failure and recovery states. For integration and release, follow the plan's browser, device and end-to-end checks.
- For visible changes, capture before and after screenshots of the same flow and viewport. Take the before screenshot from the recorded baseline before editing. Name evidence with the task ID and keep screenshots and progress files out of commits. Record unavailable evidence or checks as blockers when they are required.
- Commit coherent checkpoints as you work, with the task ID and the intent in the message. Before pausing, push the task branch and update its draft PR with the baseline SHA, latest commit, files, tests, screenshot references, blockers and next step. Keep the task in progress until all required checks pass.
- Finish each verified task with its own commit or clearly identified final checkpoint. Open or update the task PR and report completion. The maintainer merges into `main` and controls releases. Continue with the next assigned task in its own branch/worktree.

## Report

Record the task ID, date, status, commit, files, tests, evidence, blockers and remaining work in the assigned progress file and mirror the resume details in the PR. Report briefly in chat under **Work Completed**, **UI/UX Changes**, **Navigation Walkthrough**, **Verification** and **Professor Update**. Write the professor update as a short WhatsApp message in simple English or Hinglish.
