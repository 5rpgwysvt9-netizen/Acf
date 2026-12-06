pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "attendance"
include(":core")
// -PcoreOnly skips the Android module, for machines without the Android SDK (core is plain Kotlin).
if (!providers.gradleProperty("coreOnly").isPresent) include(":app")
