#!/usr/bin/env bash
#
# Copies the "copy-in" files from the finished solution into the
# resources folder of this project,
# grouped by the module section that uses them. Run it after you change
# any of these files so the resources never drift from the solution.
#
# Usage: ./scripts/copy-resources.sh

set -euo pipefail
cd "$(dirname "$0")/.."

copy() {
  local section="$1" file="$2"
  mkdir -p "resources/$section/$(dirname "$file")"
  cp "$file" "resources/$section/$file"
}

rm -rf resources/section-2 resources/section-3 resources/section-4

copy section-2 src/models/IItRequest.ts
copy section-2 src/components/shared/ThemedCard.tsx
copy section-2 src/components/shared/RequestBadge.tsx
copy section-2 src/components/shared/styles.module.scss
copy section-2 src/components/RequestForm/RequestForm.tsx

copy section-3 src/components/ApprovalQueue/ApprovalQueue.tsx
copy section-3 src/components/ApprovalQueue/RequestRow.tsx
copy section-3 src/components/ApprovalQueue/ApprovalQueue.module.scss

copy section-4 src/components/RequestsDashboard/RequestsDashboard.tsx
copy section-4 src/components/RequestsDashboard/BarChart.tsx
copy section-4 src/components/RequestsDashboard/RequestsTable.tsx
copy section-4 src/components/RequestsDashboard/dashboardData.ts
copy section-4 src/components/RequestsDashboard/RequestsDashboard.module.scss

echo "Copied resources into resources/."
