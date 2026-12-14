# build-apk.ps1 — полная сборка офлайн APK «РАСговорилка»
# 1) собирает PWA (dist), 2) копирует dist в assets Android-обёртки,
# 3) собирает подписанный release-APK, 4) кладёт его в корень репозитория.
# Запуск:  .\build-apk.ps1   (из корня репозитория)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$androidDir = Join-Path $root 'android-app'

Write-Host '== 1/4 Сборка PWA ==' -ForegroundColor Green
Push-Location $root
try {
    $env:NODE_OPTIONS = '--max-old-space-size=4096'
    # npm/vite пишут служебные сообщения в stderr — не считаем их ошибкой
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    npm run build
    $ErrorActionPreference = $prevEap
    if ($LASTEXITCODE -ne 0) { throw 'npm run build failed' }
} finally {
    Pop-Location
}

Write-Host '== 2/4 Копирование dist в assets ==' -ForegroundColor Green
# AssetsPathHandler отдаёт файлы из корня assets/, поэтому dist лежит в assets/RASgovorilka/
$www = Join-Path $androidDir 'app\src\main\assets\RASgovorilka'
if (Test-Path $www) { Remove-Item -Recurse -Force $www }
New-Item -ItemType Directory -Force -Path (Split-Path $www) | Out-Null
Copy-Item -Recurse (Join-Path $root 'dist') $www

Write-Host '== 3/4 Сборка APK (gradle) ==' -ForegroundColor Green
Push-Location $androidDir
try {
    if (-not (Test-Path (Join-Path $androidDir 'signing.properties'))) {
        Write-Warning 'Нет android-app\signing.properties — APK будет собран БЕЗ подписи (только для локальных тестов).'
    }
    if (-not $env:ANDROID_HOME) {
        $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
    }
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    gradle assembleRelease --no-daemon
    $ErrorActionPreference = $prevEap
    if ($LASTEXITCODE -ne 0) { throw 'gradle assembleRelease failed' }
} finally {
    Pop-Location
}

Write-Host '== 4/4 Копирование APK в корень ==' -ForegroundColor Green
$apk = Get-ChildItem (Join-Path $androidDir 'app\build\outputs\apk\release\*.apk') | Select-Object -First 1
$verMatch = Select-String -Path (Join-Path $androidDir 'app\build.gradle') -Pattern 'versionName "([^"]+)"' | Select-Object -First 1
$ver = if ($verMatch) { $verMatch.Matches[0].Groups[1].Value } else { $apk.BaseName }
$target = Join-Path $root "RASgovorilka-$ver.apk"
Copy-Item $apk.FullName $target -Force
Write-Host "Готово: $target ($([math]::Round((Get-Item $target).Length / 1MB, 1)) МБ)" -ForegroundColor Green