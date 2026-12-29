// Kotlin 2.5.0 fully supports Android Gradle plugin up to 9.4.1 and Gradle up to 9.8.1. Raise the three together.
plugins {
    id("com.android.application") version "9.4.1" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.5.0" apply false
}
