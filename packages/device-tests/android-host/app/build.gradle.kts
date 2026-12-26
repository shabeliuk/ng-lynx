plugins {
  id("com.android.application")
}

val lynxVersion: String by project

android {
  namespace = "io.github.shabeliuk.nglynx.host"
  compileSdk = 35

  defaultConfig {
    applicationId = "io.github.shabeliuk.nglynx.host"
    minSdk = 24
    targetSdk = 35
    versionCode = 1
    versionName = lynxVersion
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_1_8
    targetCompatibility = JavaVersion.VERSION_1_8
  }
}

dependencies {
  implementation("org.lynxsdk.lynx:lynx:$lynxVersion")
  implementation("org.lynxsdk.lynx:lynx-service-log:$lynxVersion")
  // fetch(): without it an app gets "Lynx Http Service not registered".
  implementation("org.lynxsdk.lynx:lynx-service-http:$lynxVersion")
  implementation("com.squareup.okhttp3:okhttp:4.9.0")
  implementation("androidx.appcompat:appcompat:1.7.0")
  // Lynx's services ask for Kotlin 1.6's stdlib-jdk7 and -jdk8, AppCompat for 1.8's stdlib, which
  // contains them: without one version for all, the build stops at "Duplicate class kotlin…".
  implementation(platform("org.jetbrains.kotlin:kotlin-bom:1.8.22"))
}
