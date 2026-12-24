pluginManagement {
  val lynxVersion: String by settings
  repositories {
    google()
    mavenCentral()
    gradlePluginPortal()
  }
  plugins {
    // Autolink: finds the lynx.lib.json packages in ../node_modules and links their Android code.
    id("org.lynxsdk.lynx.library-settings") version lynxVersion
    id("org.lynxsdk.lynx.library-build") version lynxVersion
  }
}

plugins {
  id("org.lynxsdk.lynx.library-settings")
}

dependencyResolutionManagement {
  repositories {
    google()
    mavenCentral()
  }
}

rootProject.name = "ng-lynx-host"
include(":app")
