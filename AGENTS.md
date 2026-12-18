# Tourism Application Development Harness

## Development Rules

- Preserve existing working functionality.
- Do not rebuild features unnecessarily.
- Avoid mock data, hardcoded responses and fabricated functionality.
- Do not expose API keys, credentials or production secrets.
- Verify each completed task through appropriate tests.
- Create a separate Git commit after each completed task (do not commit screenshots and progress update files).
- Update the assigned progress file after each task.
- Record modified files, test results, blockers and remaining work.
- Coordinate changes to shared components, API contracts and database schemas.
- Continue to the next assigned task after successful verification.
- If blocked by an external dependency, document it and proceed with another independent task.

## Definition of Done

A task is complete only when implementation is finished, relevant tests pass, existing functionality is preserved and the changes are committed.

For every task involving visible UI/UX changes, capture before-and-after screenshots wherever browser access is available. Save them with the corresponding task ID.

## Deploy to Render

The live Render service is `tourism-app` (`srv-dchnmion74is73aec9v0`) in **My Workspace** (`tea-dchbtp49v7es73ancak0`). It serves the web app and API at [tourism-app-1xve.onrender.com](https://tourism-app-1xve.onrender.com). GitHub pushes and merges to `main` trigger deploys automatically. Use the existing service for releases. The `render.yaml` Blueprint is available for provisioning a separate environment.

On the workstation, `render login` stores the CLI login locally. Select the workspace with `render workspace set tea-dchbtp49v7es73ancak0 --output text --confirm`. In a separate unattended environment, inject `RENDER_API_KEY` through its secret store and select the same workspace.

After a release reaches `main`, use `render deploys list srv-dchnmion74is73aec9v0 --output json --confirm` to check that the expected GitHub commit is live. If a manual redeploy of the tip of `main` is needed, run `render deploys create srv-dchnmion74is73aec9v0 --wait --output json --confirm`. After deployment, check the homepage, `/health`, and `/health/ready` on the live URL.

## Additional Instructions

Provide A report in the conversation after each completed task with following format :

- **Work Completed:** Summarize what was implemented, improved or fixed.
- **UI/UX Changes:** Explain what has visually changed, what users can now access and how the experience has improved.
- **Navigation Walkthrough:** Provide the exact navigation path and simple steps to access and test the feature.
- **Verification:** Mention what was tested, whether it is working and any remaining limitations.
- **Professor Update:** Provide a short, natural WhatsApp message in simple English or Hinglish that I can directly forward to my professor.

The professor update should emphasize actual progress, completed functionality and improvements without unnecessary technical terminology or exaggerated claims.

Keep the report concise. Do not include lengthy technical explanations unless requested.

Save each report in the respective agent's progress file with the task ID, date, completion status and Git commit reference.

Provide the report in the conversation after each completed task and continue with the next assigned task without waiting for approval unless a critical decision or blocker requires my involvement.