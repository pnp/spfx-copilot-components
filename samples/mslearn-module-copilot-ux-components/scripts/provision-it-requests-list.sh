#!/usr/bin/env bash
#
# Creates the "IT Requests" list for the Zava IT Concierge and fills it
# with sample requests, using the CLI for Microsoft 365.
#
# Prerequisites:
#   npm install --global @pnp/cli-microsoft365
#   m365 login
#
# Usage:
#   ./scripts/provision-it-requests-list.sh https://contoso.sharepoint.com/sites/zava-it
#
# Safe to run more than once: it skips the list, columns, and sample items
# when they already exist.

set -euo pipefail

SITE_URL="${1:?Usage: $0 <site-url>}"
LIST="IT Requests"
LIST_API="$SITE_URL/_api/web/lists/getbytitle('IT%20Requests')"

# --- 1. The list --------------------------------------------------------

if m365 spo list get --webUrl "$SITE_URL" --title "$LIST" --output json > /dev/null 2>&1; then
  echo "List '$LIST' already exists."
else
  echo "Creating list '$LIST'..."
  m365 spo list add --webUrl "$SITE_URL" --title "$LIST" --baseTemplate GenericList > /dev/null
fi

# --- 2. The columns -----------------------------------------------------

add_field() {
  local name="$1" xml="$2"
  if m365 spo field get --webUrl "$SITE_URL" --listTitle "$LIST" --internalName "$name" --output json > /dev/null 2>&1; then
    echo "  Column $name already exists."
  else
    echo "  Adding column $name..."
    m365 spo field add --webUrl "$SITE_URL" --listTitle "$LIST" --xml "$xml" --options AddFieldToDefaultView > /dev/null
  fi
}

choices() {
  local out="<CHOICES>"
  for c in "$@"; do out="$out<CHOICE>$c</CHOICE>"; done
  echo "$out</CHOICES>"
}

text_field() {
  add_field "$1" "<Field Type=\"Text\" DisplayName=\"$1\" Name=\"$1\" StaticName=\"$1\" />"
}

echo "Adding columns..."
add_field Category "<Field Type=\"Choice\" DisplayName=\"Category\" Name=\"Category\" StaticName=\"Category\" Format=\"Dropdown\">$(choices Hardware Software Access Network Other)</Field>"
add_field Priority "<Field Type=\"Choice\" DisplayName=\"Priority\" Name=\"Priority\" StaticName=\"Priority\" Format=\"Dropdown\"><Default>Normal</Default>$(choices Low Normal High Urgent)</Field>"
add_field Description "<Field Type=\"Note\" DisplayName=\"Description\" Name=\"Description\" StaticName=\"Description\" NumLines=\"6\" RichText=\"FALSE\" />"
add_field Status "<Field Type=\"Choice\" DisplayName=\"Status\" Name=\"Status\" StaticName=\"Status\" Format=\"Dropdown\"><Default>Pending</Default>$(choices Pending Approved Declined)</Field>"
text_field RequesterId
text_field RequesterName
text_field RequesterEmail
text_field Department
text_field ManagerName
text_field DeviceOrApp
add_field ApproverComment "<Field Type=\"Note\" DisplayName=\"ApproverComment\" Name=\"ApproverComment\" StaticName=\"ApproverComment\" NumLines=\"3\" RichText=\"FALSE\" />"
text_field DecidedBy
add_field DecidedOn "<Field Type=\"DateTime\" DisplayName=\"DecidedOn\" Name=\"DecidedOn\" StaticName=\"DecidedOn\" Format=\"DateTime\" />"

# --- 3. Sample items ----------------------------------------------------

ITEM_COUNT=$(m365 spo list get --webUrl "$SITE_URL" --title "$LIST" --properties ItemCount --query ItemCount --output text)
if [ "$ITEM_COUNT" != "0" ]; then
  echo "List already has $ITEM_COUNT items. Skipping sample data."
  exit 0
fi

# A date N days before now, as "yyyy-MM-dd HH:mm:ss". SharePoint reads it
# in the site's time zone, and this format works for every regional
# setting. Works with macOS (BSD) and Linux (GNU) date.
days_ago() {
  date -v-"$1"d '+%Y-%m-%d %H:%M:%S' 2> /dev/null || date -d "$1 days ago" '+%Y-%m-%d %H:%M:%S'
}

# Placeholder Entra object ID, one per sample requester.
requester_id() {
  case "$1" in
    "Tom Becker") echo "00000000-0000-0000-0000-000000000001" ;;
    "Aisha Khan") echo "00000000-0000-0000-0000-000000000002" ;;
    "Lucas Moreau") echo "00000000-0000-0000-0000-000000000003" ;;
    "Mei Lin") echo "00000000-0000-0000-0000-000000000004" ;;
    "Sam Okafor") echo "00000000-0000-0000-0000-000000000005" ;;
    "Elena Rossi") echo "00000000-0000-0000-0000-000000000006" ;;
    "Jonas Berg") echo "00000000-0000-0000-0000-000000000007" ;;
    *) echo "00000000-0000-0000-0000-000000000008" ;;
  esac
}

echo "Adding sample items..."
# daysAgo|Title|Category|Priority|Status|Requester|Department|Description|Comment
while IFS='|' read -r days title category priority status requester dept description comment; do
  first="${requester%% *}"
  last="${requester#* }"
  email="$(echo "$first.$last@zava.example" | tr '[:upper:]' '[:lower:]')"

  decided=()
  if [ "$status" != "Pending" ]; then
    decided=(--DecidedBy "Service Desk" --ApproverComment "$comment")
  fi

  # listitem add treats every unknown option as a column, so it can't
  # take --query. Read the new item's Id from the JSON output instead.
  # (m365 reads stdin, so each call inside this loop gets < /dev/null to
  # keep it from swallowing the sample data below.)
  id=$(m365 spo listitem add --webUrl "$SITE_URL" --listTitle "$LIST" \
    --Title "$title" --Category "$category" --Priority "$priority" --Status "$status" \
    --Description "$description" --RequesterId "$(requester_id "$requester")" \
    --RequesterName "$requester" --RequesterEmail "$email" --Department "$dept" \
    ${decided[@]+"${decided[@]}"} --output json < /dev/null |
    sed -n 's/^ *"Id": *\([0-9]*\).*/\1/p' | head -n 1)

  # Backdate Created (and Modified) so the dashboard periods differ.
  # validateUpdateListItem with bNewDocumentUpdate=true can set the
  # read-only Created column without adding a new version.
  created="$(days_ago "$days")"
  values="{\"FieldName\":\"Created\",\"FieldValue\":\"$created\"},{\"FieldName\":\"Modified\",\"FieldValue\":\"$created\"}"
  if [ "$status" != "Pending" ]; then
    values="$values,{\"FieldName\":\"DecidedOn\",\"FieldValue\":\"$(days_ago $((days - 1)))\"}"
  fi
  m365 request --method post --url "$LIST_API/items($id)/ValidateUpdateListItem" \
    --accept "application/json;odata=nometadata" --content-type "application/json" \
    --body "{\"formValues\":[$values],\"bNewDocumentUpdate\":true}" > /dev/null < /dev/null

  echo "  #$id $title ($days days ago)"
done << 'EOF'
60|Second monitor for hybrid desk|Hardware|Low|Approved|Tom Becker|Finance|Need a second 27 inch monitor at the Tuesday/Thursday desk.|
56|Access to Finance SharePoint site|Access|Normal|Approved|Aisha Khan|Finance|New role on the FP&A team.|
51|VPN drops every 20 minutes|Network|High|Approved|Lucas Moreau|Sales|Happens on hotel Wi-Fi and at home.|
48|Install Figma desktop app|Software|Low|Declined|Mei Lin|Marketing|Prefer the desktop app over the browser.|Browser version is the supported option.
42|Replace cracked laptop screen|Hardware|High|Approved|Sam Okafor|Operations|Dropped in transit.|
35|Guest Wi-Fi for vendor workshop|Network|Normal|Approved|Elena Rossi|Procurement|Twelve guests for the vendor workshop.|
28|Power BI Pro license|Software|Normal|Approved|Jonas Berg|Finance|Need to publish the monthly close report.|
27|Admin rights to install drivers|Access|Normal|Declined|Lucas Moreau|Sales|Printer driver at a client site.|Service desk will install it remotely.
25|Headset for customer calls|Hardware|Normal|Approved|Aisha Khan|Finance|Current headset mic is failing.|
21|Shared mailbox for events team|Access|Normal|Approved|Elena Rossi|Procurement|events@ shared mailbox for 4 people.|
18|Docking station not detecting monitors|Hardware|High|Pending|Mei Lin|Marketing|USB-C dock stopped after the firmware update.|
15|Teams Premium for webinar series|Software|Normal|Pending|Priya Shah|Marketing|Registration pages and branded lobby for the Q1 webinar series.|
12|Office Wi-Fi slow on 3rd floor|Network|Normal|Pending|Tom Becker|Finance|Speed tests under 5 Mbps after 2 PM.|
6|Contractor access to project site|Access|Urgent|Pending|Sam Okafor|Operations|Contractor starts Monday; needs read access to the Plant 2 site.|
4|Replace failing laptop battery|Hardware|Normal|Pending|Jonas Berg|Finance|Battery lasts about 40 minutes.|
3|Adobe Acrobat Pro license|Software|Low|Pending|Elena Rossi|Procurement|Need to edit supplier PDFs.|
1|Conference room display won't cast|Other|High|Pending|Lucas Moreau|Sales|Room 4.12, casting fails from Windows laptops.|
EOF

echo "Done. Point SITE_URL in src/config.ts at $SITE_URL."
