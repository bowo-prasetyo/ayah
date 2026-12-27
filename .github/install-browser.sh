#!/usr/bin/env bash
# Installs a browser for the tests, and the system packages that it needs, on a GitHub machine.
#
# This normally takes half a minute. When the package server is slow, it once took half an hour, and nothing
# could be published. GitHub's machines switch to another server only when the first one does not answer, not
# when it is slow. So every attempt has a time limit here, and later attempts leave out the first server.
set -euo pipefail

browser=$1
limit=${ATTEMPT_LIMIT:-240} # seconds
playwright=node_modules/.bin/playwright
mirrors=/etc/apt/apt-mirrors.txt

for attempt in 1 2 3; do
  # As root from the start, because otherwise the time limit could not stop apt.
  if sudo env "PATH=$PATH" timeout --kill-after=10 "$limit" "$playwright" install-deps "$browser" &&
    timeout --kill-after=10 "$limit" "$playwright" install "$browser"; then
    exit 0
  fi
  echo "::warning::Installing $browser failed or took longer than $limit seconds (attempt $attempt of 3)."
  limit=240
  # Repairs an installation that was stopped halfway. dpkg first finishes what it is doing, up to a minute here.
  # Packages that were already downloaded are kept.
  for _ in $(seq 60); do
    pgrep -x 'apt-get|dpkg' >/dev/null || break
    sleep 1
  done
  sudo dpkg --configure -a || true
  if [ -f "$mirrors" ] && grep -q 'priority:2' "$mirrors"; then
    sudo sed -i '/priority:1/d' "$mirrors"
  fi
  sudo timeout --kill-after=10 "$limit" apt-get --fix-broken --yes install || true
done
exit 1
