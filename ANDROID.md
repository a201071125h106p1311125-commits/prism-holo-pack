# Android 打包说明

本项目已通过 Capacitor 生成 Android 原生工程，目录为 `android/`。Web 资源在打包时会从 `www/` 复制到 `android/app/src/main/assets/public/`。

## 当前状态



* Web 端已通过 `node server.mjs` 本地预览。

* Android 工程已生成并同步了当前 Web 资源。

* Debug APK 已在本机构建成功，路径为 `android\app\build\outputs\apk\debug\app-debug.apk`。

## 本机生成 Debug APK

### 前置条件



* JDK 21（Capacitor Android 9 使用 Java 21 编译）

* Android SDK Platform 36、Build Tools 36.0.0、Platform Tools

* 本机已配置 `ANDROID_HOME`；当前构建环境使用 `C:\Android\sdk`

### 命令步骤



```
npm install
npm run android:sync
cd android
.\gradlew.bat assembleDebug
```

构建完成后，APK 位于：



```
android\app\build\outputs\apk\debug\app-debug.apk
```

安装到已开启 USB 调试的 Android 设备：



```
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

## 通过 GitHub Actions 生成 APK

仓库包含 `.github/workflows/android-apk.yml`。推送到 GitHub 后，可在 Actions 页面触发构建；构建完成后在工作流产物中下载 `prism-holo-pack-android-debug`。

## 修改 Web 资源后重新同步



```
npm run android:sync
```

该命令会重新复制 `index.html`、`src/`、`assets/` 到 `www/`，并同步到 Android 工程。