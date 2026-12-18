@echo off
setlocal
cd /d "%~dp0"
if not exist "DiceTwin.html" (
 echo Extract all files before installing DiceTwin.
 pause
 exit /b 1
)
set "dest=%LOCALAPPDATA%\DiceTwin"
if not exist "%dest%" mkdir "%dest%"
copy /y "DiceTwin.html" "%dest%\DiceTwin.html" >nul
if errorlevel 1 goto failed
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $file=Join-Path $env:dest 'DiceTwin.html'; $edge=Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'; $menu=[Environment]::GetFolderPath('Programs'); $sc=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $menu 'DiceTwin.lnk')); if (Test-Path $edge) {$sc.TargetPath=$edge; $sc.Arguments='--app='+([Uri]$file).AbsoluteUri} else {$sc.TargetPath=$file}; $sc.Description='DiceTwin motion lab'; $sc.Save()"
if errorlevel 1 goto failed
echo Installed. Launch DiceTwin from the Start menu.
pause
exit /b 0
:failed
echo Could not install the shortcut. Open DiceTwin.html directly in Chrome or Edge.
pause
exit /b 1
