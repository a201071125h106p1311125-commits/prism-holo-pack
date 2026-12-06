@echo off
setlocal
set "JAVA_HOME=C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot"
set "ANDROID_HOME=C:\Android\sdk"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\cmdline-tools\latest\bin;%PATH%"
"%ANDROID_HOME%\cmdline-tools\latest\bin\sdkmanager.bat" --sdk_root="%ANDROID_HOME%" --install "platforms;android-36" "build-tools;36.0.0"
