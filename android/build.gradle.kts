// BarMate 안드로이드 앱: https://barmate-chi.vercel.app 를 크롬 TWA(Trusted Web Activity)로 띄운다.
// 앱 코드는 없다. 화면·기능은 전부 웹앱이고, 웹을 배포하면 앱도 바로 바뀐다.
import java.util.Properties

plugins {
    id("com.android.application") version "9.1.1"
}

// 서명 키는 저장소 밖에 둔다. 파일이 없으면 release APK가 서명 없이 나온다(설치 불가).
// 키가 바뀌면 public/.well-known/assetlinks.json 의 지문도 바꿔야 주소창 없이 뜬다.
val keystoreProps = Properties().apply {
    val f = file("${System.getProperty("user.home")}/.android/barmate-keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "com.choijunhuk.barmate"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.choijunhuk.barmate"
        minSdk = 26
        targetSdk = 36
        versionCode = 2
        versionName = "0.6.0"
    }

    signingConfigs {
        if (!keystoreProps.isEmpty) {
            create("release") {
                storeFile = file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("release")
        }
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
}
