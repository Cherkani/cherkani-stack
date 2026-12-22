param(
    [Parameter(Mandatory=$true)][string]$ConfigPath,
    [switch]$Uninstall,
    [string]$RemoveProfileID = '',
    [switch]$ValidateOnly,
    [string]$RegistryPath = 'HKCU:\Software\Classes\codex',
    [string]$ProgramsRoot = '',
    [switch]$SkipPathUpdate
)
$ErrorActionPreference = 'Stop'
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$root = Split-Path -Parent $ConfigPath
$backup = Join-Path $root 'codex-handler-backup.reg'
$key = $RegistryPath
if ($RegistryPath -match '^HKCU:\\(.+)$') {
    $registryKeyForRegExe = 'HKCU\' + $Matches[1]
} else {
    throw 'RegistryPath must be a key under HKCU'
}
$programsRoot = $ProgramsRoot
if (-not $programsRoot) { $programsRoot = [Environment]::GetFolderPath('Programs') }
$menu = Join-Path $programsRoot 'Multi Codex'
if ($RemoveProfileID) {
    $shell = New-Object -ComObject WScript.Shell
    $arguments = '--root "' + $root + '" launch ' + $RemoveProfileID
    if (Test-Path -LiteralPath $menu) {
        Get-ChildItem -LiteralPath $menu -Filter '*.lnk' | ForEach-Object {
            $shortcut = $shell.CreateShortcut($_.FullName)
            if ($shortcut.TargetPath -eq $config.cliPath -and $shortcut.Arguments -eq $arguments) {
                $retired = Join-Path $root 'retired-launchers'
                New-Item -ItemType Directory -Path $retired -Force | Out-Null
                Move-Item -LiteralPath $_.FullName -Destination (Join-Path $retired (([Guid]::NewGuid().ToString()) + '.lnk'))
            }
        }
    }
    return
}
if ($Uninstall) {
    $ownedCommand = '"' + $config.cliPath + '" --root "' + $root + '" callback "%1"'
    if ((Test-Path "$key\shell\open\command") -and ((Get-ItemProperty "$key\shell\open\command").'(default)' -eq $ownedCommand)) {
        Remove-Item -LiteralPath $key -Recurse
        if (Test-Path $backup) { & reg.exe import $backup | Out-Null; if ($LASTEXITCODE -ne 0) { throw 'Registry restore failed' } }
    }
    if (Test-Path -LiteralPath $menu) {
        $shell = New-Object -ComObject WScript.Shell
        $prefix = '--root "' + $root + '" launch '
        Get-ChildItem -LiteralPath $menu -Filter '*.lnk' | ForEach-Object {
            $shortcut = $shell.CreateShortcut($_.FullName)
            if ($shortcut.TargetPath -eq $config.cliPath -and $shortcut.Arguments.StartsWith($prefix)) { Remove-Item -LiteralPath $_.FullName }
        }
        if (-not (Get-ChildItem -LiteralPath $menu)) { Remove-Item -LiteralPath $menu }
    }
    return
}
$plans = @()
if ($config.profiles.Count -lt 1 -or $config.profiles.Count -gt 100) { throw 'Configuration must contain between 1 and 100 profiles' }
if (-not (Test-Path -LiteralPath $config.cliPath -PathType Leaf)) { throw 'Configured CLI executable does not exist' }
$seenNames = @{}
$shell = $null
if (-not $ValidateOnly -and (Test-Path -LiteralPath $menu)) { $shell = New-Object -ComObject WScript.Shell }
foreach ($profile in $config.profiles) {
    if ([string]$profile.id -notmatch '^[1-9][0-9]*$') { throw 'Profile ID is invalid' }
    $profileName = [string]$profile.name
    if ([string]::IsNullOrWhiteSpace($profileName) -or $profileName -ne $profileName.Trim() -or $profileName.Length -gt 80 -or $profileName -match '[\\/:*?"<>|]' -or $profileName.EndsWith('.')) { throw 'Profile name is invalid for a Windows shortcut' }
    $displayName = $profileName
    if ($displayName -notmatch '^Codex[ (]') { $displayName = 'Codex ' + $displayName }
    if ($seenNames.ContainsKey($displayName)) { throw "Duplicate Windows shortcut name: $displayName" }
    $seenNames[$displayName] = $true
    $iconName = ([string]$profile.iconColor).ToLowerInvariant()
    if ($iconName -match '^#[0-9a-f]{6}$') { $iconName = 'custom-' + $iconName.Substring(1) }
    elseif ($iconName -notin @('white', 'yellow', 'blue', 'purple', 'teal')) { throw "Profile icon color is invalid: $iconName" }
    $iconPath = Join-Path $root ('icons\' + $iconName + '.ico')
    if (-not (Test-Path -LiteralPath $iconPath -PathType Leaf)) { throw "Profile icon is missing: $iconPath" }
    $destination = Join-Path $menu ($displayName + '.lnk')
    $arguments = '--root "' + $root + '" launch ' + $profile.id
    if (-not $ValidateOnly -and (Test-Path -LiteralPath $destination)) {
        $existing = $shell.CreateShortcut($destination)
        if ($existing.TargetPath -ne $config.cliPath -or $existing.Arguments -ne $arguments) { throw "Another shortcut already uses $displayName" }
    }
    $plans += [PSCustomObject]@{
        id = [string]$profile.id
        name = $profileName
        destination = $destination
        arguments = $arguments
        iconLocation = (Join-Path $root ('icons\' + $iconName + '.ico')) + ',0'
    }
}
if ($ValidateOnly) {
    [PSCustomObject]@{ callbackCommand = '"' + $config.cliPath + '" --root "' + $root + '" callback "%1"'; shortcuts = @($plans) } | ConvertTo-Json -Depth 5 -Compress
    return
}
if (-not (Test-Path (Join-Path $root 'registry-backup-made'))) {
    if (Test-Path $key) { & reg.exe export $registryKeyForRegExe $backup /y | Out-Null; if ($LASTEXITCODE -ne 0) { throw 'Registry backup failed' } }
    New-Item -ItemType File -Path (Join-Path $root 'registry-backup-made') | Out-Null
}
New-Item -Path "$key\shell\open\command" -Force | Out-Null
Set-Item -Path $key -Value 'URL:Multi Codex'
New-ItemProperty -Path $key -Name 'URL Protocol' -Value '' -Force | Out-Null
$command = '"' + $config.cliPath + '" --root "' + $root + '" callback "%1"'
Set-Item -Path "$key\shell\open\command" -Value $command
New-Item -ItemType Directory -Path $menu -Force | Out-Null
if ($null -eq $shell) { $shell = New-Object -ComObject WScript.Shell }
foreach ($plan in $plans) {
    # Retire earlier shortcuts for this same CLI/profile, including old numbered names.
    Get-ChildItem -LiteralPath $menu -Filter '*.lnk' | ForEach-Object {
        $existing = $shell.CreateShortcut($_.FullName)
        if ($_.FullName -ne $plan.destination -and $existing.TargetPath -eq $config.cliPath -and $existing.Arguments -eq $plan.arguments) {
            $retired = Join-Path $root 'retired-launchers'
            New-Item -ItemType Directory -Path $retired -Force | Out-Null
            Move-Item -LiteralPath $_.FullName -Destination (Join-Path $retired (([Guid]::NewGuid().ToString()) + '.lnk'))
        }
    }
    $shortcut = $shell.CreateShortcut($plan.destination)
    $shortcut.TargetPath = $config.cliPath
    $shortcut.Arguments = $plan.arguments
    $shortcut.Description = $plan.name
    $shortcut.IconLocation = $plan.iconLocation
    $shortcut.WorkingDirectory = $root
    $shortcut.Save()
}
if (-not $SkipPathUpdate) {
    $bin = Split-Path -Parent $config.cliPath
    $userPath = [Environment]::GetEnvironmentVariable('PATH', 'User')
    if (($userPath -split ';') -notcontains $bin) { [Environment]::SetEnvironmentVariable('PATH', "$userPath;$bin", 'User') }
}
Write-Output 'Start-menu shortcuts and per-user codex:// registration installed. If Windows retains another default, select Multi Codex in Default Apps. Open a new terminal to use the CLI.'
