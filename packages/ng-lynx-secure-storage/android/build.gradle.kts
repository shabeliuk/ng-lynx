// Included in the host app's build by Lynx Autolink (org.lynxsdk.lynx.library-settings).
plugins {
  id("com.android.library")
}

// Compile against the host's Lynx: `ext["lynxVersion"]` in its root project, if it sets one.
val lynxVersion = rootProject.findProperty("lynxVersion")?.toString() ?: "4.0.3"

android {
  namespace = "io.github.shabeliuk.nglynx.securestorage"
  compileSdk = 35

  defaultConfig {
    minSdk = 23
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_1_8
    targetCompatibility = JavaVersion.VERSION_1_8
  }
}

dependencies {
  compileOnly("org.lynxsdk.lynx:lynx:$lynxVersion")
  // Writes the LynxLibraryProviderImpl that Autolink registers.
  annotationProcessor("org.lynxsdk.lynx:lynx-processor:$lynxVersion")
  implementation("androidx.biometric:biometric:1.1.0")
}
