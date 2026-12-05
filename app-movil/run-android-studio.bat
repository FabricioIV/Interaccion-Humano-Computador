@echo off
REM ===============================================================
REM  GoRide · Abrir el emulador y el proyecto en Android Studio
REM  Ejecutar este archivo: doble clic o desde PowerShell/CMD
REM ===============================================================
setlocal

set "ANDA_DIR=%~dp0android"
set "STUDIO=C:\Program Files\Android\Android Studio\bin\studio64.exe"
set "JAVA_HOME=C:\Program Files\Java\jdk-24"
set "ANDROID_HOME=C:\Users\FABRICIO\AppData\Local\Android\Sdk"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
set "EMULATOR=%ANDROID_HOME%\emulator\emulator.exe"
set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"

if not exist "%STUDIO%" (
  echo [ERROR] Android Studio no se encontro en %STUDIO%
  echo Ajusta STUDIO en este archivo o instala Android Studio.
  pause
  exit /b 1
)

if not exist "%ANDA_DIR%\gradlew.bat" (
  echo [ERROR] No existe android\gradlew.bat. Ejecuta primero: npx cap add android
  pause
  exit /b 1
)

REM Lanza en segundo plano el centrado: espera a que aparezca la ventana del emulador y la ubica en el centro de la pantalla
start "" /B powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0centrar-emulador.ps1" 180

echo ===========================================
echo GoRide - Lanzando Android Studio + emulador
echo ===========================================
echo Proyecto  : %ANDA_DIR%
echo Java      : %JAVA_HOME%
echo SDK       : %ANDROID_HOME%
echo Studio    : %STUDIO%
echo.

REM Si el emulador no esta corriendo, lo lanzo en segundo plano
set RUNNING=0
"%ADB%" get-state >nul 2>&1
if %errorlevel%==0 set RUNNING=1
if %RUNNING%==0 (
  echo [1/3] Lanzando emulador GoRide_API_34 en segundo plano ...
  start "" /B "%EMULATOR%" -avd GoRide_API_34 -gpu auto -no-snapshot-load
) else (
  echo [1/3] Emulador ya activo (%RUNNING%).
)

echo [2/3] Abriendo Android Studio apuntando al proyecto GoRide ...
start "" "%STUDIO%" "%ANDA_DIR%"

echo [3/3] Listo. Cuando Android Studio termine de sincronizar Gradle:
echo     - Pulse el boton verde Run (triangulo).
echo     - Apareceran "GoRide_API_34" en la lista de dispositivos.
echo     - La app GoRide se instalara en el emulador.
echo.
echo Si el emulador no arranca, revise virtualizacion (Intel HAXM / Hyper-V)
echo y la imagen del sistema: Android 14 ("UpsideDownCake") google_apis
endlocal
pause
