# Deployment hook

Beta and production are not deployed by a CI job. A script on the hosting
servers receives GitLab **pipeline** webhooks and deploys the `site.tar.gz`
artifact of specific jobs. This page records how that script works, so CI
changes do not break deployments. [CI pipeline and test performance](ci.md)
summarizes the resulting rules for `.gitlab-ci.yml`.

> **Important:** the script lives on the hosting servers, not in this repository, and the
> infrastructure team maintains it. The copy below is a **reconstruction**: an
> older copy of the script with the two changes the infrastructure team made in
> December 2026 applied by hand. Treat the server copy as authoritative, and
> update this page when the script changes.

## Behavior

1. GitLab sends a webhook for pipeline events. Anything other than a pipeline
   event is ignored.
2. Nothing happens unless the **whole pipeline** has status `success`. A failing
   job anywhere in the pipeline therefore blocks every deployment.
3. The script picks jobs **by name** from the webhook's `builds` list. The stage
   does not matter.
   - A push or manual (`web`) pipeline on `main` deploys beta from the job
     named `deploy`, then production from the job named `publish`.
   - A merge request pipeline deploys beta from the job named `deploy`.
   - Other pipelines, such as pushes to branches without a merge request, deploy
     nothing.
4. For each target, the script checks that the job succeeded, downloads
   `jobs/<job id>/artifacts/site.tar.gz` from the GitLab API without
   authentication, extracts its top-level `public/` directory into
   `public.<pid>`, atomically points the `live` symlink at it, and removes the
   previous release.

Consequences for CI:

- Exactly one job may be named `deploy` and one `publish`. Two jobs with the
  same name make the job lookup return two records, and the deployment fails.
  Do not use `parallel:` on these jobs, because GitLab renames them
  (`deploy 1/2`).
- Both jobs must publish `site.tar.gz` with a top-level `public/` directory.
  The two files differ: `deploy` publishes the beta archive, and `publish`
  renames the production archive to `site.tar.gz`
  ([Beta overrides](architecture.md#beta-overrides)).
- Job artifacts must be publicly downloadable, because the script does not
  authenticate.
- Adding a job adds a deployment gate. `allow_failure` and manual jobs change
  what "the pipeline succeeded" means.

## Changes from the older copy

The infrastructure team made two changes:

1. **Select jobs by name only.** The older copy also required
   `.stage == "test"`, which stopped matching once the jobs moved to other
   stages:

   ```bash
   job="$(jq -c --arg job_name "$job_name" '.builds[] | select(.name == $job_name)' <<<"$data")"
   ```

2. **Fail loudly when the download fails.** Before this change, a GitLab error
   page was saved as the archive and passed to `tar`. With `--fail` and
   `set -e`, an HTTP error stops the script with a clear message:

   ```bash
   curl --fail --location --silent --show-error --output "$output" "$url"
   ```

## Open question

The merge request branch of the script does not check where a merge request
comes from. A merge request **from a fork** whose pipeline succeeds deploys its
artifact to beta. If that is not intended, the script can skip the deployment
when `.object_attributes.source_project_id` and `.project.id` differ in the
webhook payload. Confirm with the infrastructure team before relying on either
behavior.

## Reconstructed script

```bash
#!/bin/bash

data="$(cat $GITLAB_DATA)"

set -e
set -o nounset

kind="$(jq -r .object_kind <<<$data)"
if ! [[ "$kind" == pipeline ]]; then
    # ignore non-pipeline events
    exit 0
fi

pipeline_source="$(jq -r .object_attributes.source <<<$data)"
branch="$(jq -r .object_attributes.ref <<<$data)"

status="$(jq -r .object_attributes.status <<<$data)"
[[ "$status" == success ]] || exit 0

project_id="$(jq -r .project.id <<<$data)"

project_name="$(jq -r .project.path_with_namespace <<<$data || echo "$project_id")"

deploy_one(){
  job_name="$1"
  deploy_location="$2"
  # Changed: select by job name only (the stage no longer matters).
  job="$(jq -c --arg job_name "$job_name" '.builds[] | select(.name == $job_name)' <<<"$data")"

  if [[ -z "$job" ]]; then
    # Job missing
    return
  fi

  # check job status
  status="$(jq <<<$job -r '.status')"
  [[ "$status" == success ]] || return

  job_id="$(jq <<<$job -r '.id')"

  # latest
  # https://gitlab.com/api/v4/projects/$project_id/jobs/artifacts/$branch/download?job=pages

  # artifact from the job
  url="https://gitlab.com/api/v4/projects/$project_id/jobs/$job_id/artifacts/site.tar.gz"

  output="$(pwd)/site-$$.tar.gz"
  # Changed: fail explicitly on HTTP errors and follow redirects.
  curl --fail --location --silent --show-error --output "$output" "$url"

  cd "$deploy_location"
  rm -rf public
  tar xf "$output" public
  rm "$output"

  next_location="public.$$"
  rm -rf "$next_location"
  mv public "$next_location"
  current_live="$(readlink live ||:)"

  logger -p syslog.notice --id=$$ "Deploying from $project_name, job $job_name $job_id"
  ln -nfs "$next_location" live

  if [[ "$current_live" =~ ^public.[0-9]+$ ]]; then
  	rm -rf "$current_live"
  fi
  echo "deployed ${deploy_location##*/}"
}

case "$pipeline_source" in
  push|web)
    # Update live website on push to the "main" branch.
    # And on manual pipeline run on "main" branch.
    # Otherwise, ignore.
    if [[ "$branch" == main ]]; then
      deploy_one deploy "/var/www/beta.xenproject.org"
      deploy_one publish "/var/www/www.xenproject.org"
    fi
    ;;
  merge_request_event)
    # Update secondary website for merge requests.
    deploy_one deploy "/var/www/beta.xenproject.org"
    ;;
  *)
    exit 0
    ;;
esac
```
