#requires -Version 5.1
<#
.SYNOPSIS
Builds the manual GiveTime Plugin Microsoft 365 app package (five root files).
.DESCRIPTION
SPFx 1.24.2 does not generate this ZIP. -Review builds a non-routable review ZIP.
-TenantUrl builds a tenant ZIP: both MCP endpoint URLs are replaced together.
Nothing is deployed and nothing is uploaded.
.EXAMPLE
./Package-Plugin.ps1 -Review
./Package-Plugin.ps1 -TenantUrl https://<tenant>.sharepoint.com
#>
[CmdletBinding(DefaultParameterSetName='Review')]
param(
    [Parameter(ParameterSetName='Review')] [switch] $Review,
    [Parameter(Mandatory, ParameterSetName='Tenant')] [string] $TenantUrl,
    [string] $OutputPath
)

$ErrorActionPreference = 'Stop'
$files = 'manifest.json', 'declarativeAgent.json', 'ai-plugin.json', 'color.png', 'outline.png'
$utf8 = [Text.UTF8Encoding]::new($false)
$bytes = @{}
$json = @{}
foreach ($file in $files) {
    $bytes[$file] = [IO.File]::ReadAllBytes((Join-Path $PSScriptRoot $file))
    if ($file.EndsWith('.json')) {
        $text = $utf8.GetString($bytes[$file]).TrimStart([char]0xFEFF)
        if ($text -match '\$\[|\{\{') { throw "Unresolved template in $file. Use literal values." }
        $json[$file] = ConvertFrom-Json -InputObject $text
    }
}

$solution = Get-Content -Raw -Path (Join-Path $PSScriptRoot '../config/package-solution.json') | ConvertFrom-Json
$solutionId = $solution.solution.id
if ($solutionId -notmatch '\A[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}\z') { throw 'Could not read the solution id from config/package-solution.json.' }

$app = $json['manifest.json']
$agent = $json['declarativeAgent.json']
$action = $json['ai-plugin.json']
$remote = $app.agentConnectors[0].toolSource.remoteMcpServer
$runtime = $action.runtimes[0]
$route = "/_api/mcp/spfx?solutionId=$solutionId"
$reviewOrigin = 'https://spfx-review.invalid'
$starters = $agent.conversation_starters

if ($app.id -notmatch '\A[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}\z' -or $app.id -ceq $solutionId -or $app.id -ceq 'd087d765-f2a0-439c-a287-60b6ff73a13b' -or
    $app.name.short -cne 'GiveTime Plugin' -or $agent.name -cne 'GiveTime Plugin' -or $app.developer.name -cne 'PnP Community' -or
    !$app.description.short -or $app.description.short.Length -gt 80 -or
    $app.copilotAgents.declarativeAgents.Count -ne 1 -or $app.copilotAgents.declarativeAgents[0].id -cne 'giveTimePluginAgent' -or
    $app.copilotAgents.declarativeAgents[0].file -cne 'declarativeAgent.json' -or
    $agent.actions.Count -ne 1 -or $agent.actions[0].id -cne 'giveTimePluginAction' -or $agent.actions[0].file -cne 'ai-plugin.json' -or
    [string]::IsNullOrWhiteSpace($agent.instructions) -or $agent.instructions.Length -gt 4000 -or $starters.Count -ne 4 -or
    $app.icons.color -cne 'color.png' -or $app.icons.outline -cne 'outline.png') {
    throw 'Check the GiveTime Plugin identity, short description (1-80 characters), icons, literal instructions, four starters and agent-to-action references.'
}
if ($app.agentConnectors.Count -ne 1 -or $app.agentConnectors[0].id -cne 'givetime-tools' -or $action.runtimes.Count -ne 1 -or $runtime.type -cne 'RemoteMCPServer' -or
    $action.namespace -cne 'giveTimePlugin' -or $action.name_for_human -cne 'GiveTime Plugin' -or $action.name_for_human.Length -gt 20 -or
    $action.description_for_human.Length -gt 100 -or $action.description_for_model.Length -gt 2048 -or
    $action.PSObject.Properties.Name -contains 'contact_email' -or
    $action.schema_version -cne 'v2.4' -or $action.'$schema' -cne 'https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json' -or
    $action.functions -isnot [array] -or $action.functions.Count -ne 0 -or $runtime.run_for_functions.Count -ne 1 -or $runtime.run_for_functions[0] -cne '*' -or
    $remote.authorization.type -cne 'None' -or $runtime.auth.type -cne 'None' -or
    $remote.PSObject.Properties.Name -contains 'mcpToolDescription' -or $runtime.spec.PSObject.Properties.Name -contains 'mcp_tool_description' -or
    $remote.mcpServerUrl -cne $runtime.spec.url -or ([uri]$remote.mcpServerUrl).PathAndQuery -cne $route) {
    throw 'Both entry points must dynamically discover the same GiveTime SPFx solution (solution id from config/package-solution.json). Do not include static tools.'
}
foreach ($key in 'websiteUrl', 'privacyUrl', 'termsOfUseUrl') {
    $url = [uri] $app.developer.$key
    if (!$url.IsAbsoluteUri -or $url.Scheme -ne 'https' -or $url.HostNameType -ne 'Dns' -or !$url.IsDefaultPort -or $url.UserInfo -or $url.Query -or $url.Fragment -or
        $url.Host -notmatch '\.[a-z]{2,}\z' -or $url.Host -match '(?:^|\.)(?:invalid|localhost|local|internal|home\.arpa|test|example|example\.(?:org|net|com))\z') {
        throw "developer.$key must be a public HTTPS URL."
    }
}

$isTenant = $PSCmdlet.ParameterSetName -eq 'Tenant'
if ($isTenant) {
    if ($TenantUrl -notmatch '\Ahttps://[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.sharepoint\.com/?\z' -or $TenantUrl -match '-(?:admin|my)\.sharepoint\.com') {
        throw 'Use the commercial SharePoint tenant root (https://<tenant>.sharepoint.com), not an admin, personal or site URL.'
    }
    $endpoint = ([uri] $TenantUrl).GetLeftPart([UriPartial]::Authority) + $route
    $remote.mcpServerUrl = $endpoint
    $runtime.spec.url = $endpoint
    foreach ($file in 'manifest.json', 'ai-plugin.json') {
        $bytes[$file] = $utf8.GetBytes((ConvertTo-Json -InputObject $json[$file] -Depth 100) + "`n")
    }
} elseif ($remote.mcpServerUrl -cne ($reviewOrigin + $route)) {
    throw 'Review packages must use the non-routable review endpoint. For a tenant package pass -TenantUrl.'
}

if (!$OutputPath) {
    $name = if ($isTenant) { 'givetime-plugin.zip' } else { 'givetime-plugin-review.zip' }
    $OutputPath = Join-Path $PSScriptRoot $name
}
$destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
if ([IO.Path]::GetExtension($destination) -ine '.zip') { throw 'OutputPath must be a ZIP file.' }

$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
    $tracked = & git -C $PSScriptRoot ls-files --error-unmatch -- $destination 2>$null
    if ($LASTEXITCODE -eq 0 -and $tracked) { throw 'Refusing to overwrite a git-tracked file. Generated ZIPs must stay untracked.' }
}

Add-Type -AssemblyName System.IO.Compression
$buffer = [IO.MemoryStream]::new()
try {
    $archive = [IO.Compression.ZipArchive]::new($buffer, [IO.Compression.ZipArchiveMode]::Create, $true)
    try {
        foreach ($file in $files) {
            $entry = $archive.CreateEntry($file)
            $entry.LastWriteTime = [datetimeoffset] '2000-01-01T00:00:00Z'
            $stream = $entry.Open()
            try { $stream.Write($bytes[$file], 0, $bytes[$file].Length) } finally { $stream.Dispose() }
        }
    } finally { $archive.Dispose() }
    [IO.File]::WriteAllBytes($destination, $buffer.ToArray())
} finally { $buffer.Dispose() }

$hash = (Get-FileHash -Algorithm SHA256 -Path $destination).Hash
Write-Output "Created $destination ($((Get-Item $destination).Length) bytes, SHA-256 $hash)"
Write-Output "Endpoint: $($remote.mcpServerUrl)"
Write-Output 'Nothing was deployed or uploaded.'
