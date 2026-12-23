#!/bin/sh
# Stands at scripts/preview-deploy.sh in a project whose Preview command still names that path. The script itself is at
# packages/cloudflare/scripts/preview-deploy.sh. Remove this file once the settings name the new path
# (docs/operations/update-from-kit.md, section 3a). FETCH_HEAD is main: the Preview command has just fetched it.
set -eu
/usr/bin/git -c safe.bareRepository=explicit show FETCH_HEAD:packages/cloudflare/scripts/preview-deploy.sh > /tmp/preview-deploy-main.sh
exec /bin/sh /tmp/preview-deploy-main.sh
