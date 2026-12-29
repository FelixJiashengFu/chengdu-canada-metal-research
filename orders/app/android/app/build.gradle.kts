plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Gradle reads gradle.properties as Latin-1, which would garble Chinese values.
fun setting(name: String) = String(providers.gradleProperty("lisheng.$name").get().toByteArray(Charsets.ISO_8859_1), Charsets.UTF_8)
fun quoted(name: String) = "\"${setting(name)}\""
val keystore: String? = System.getenv("LISHENG_KEYSTORE")

android {
    namespace = "com.cdlishengmetal.app"
    compileSdk { version = release(37) { minorApiLevel = 2 } }

    defaultConfig {
        // Fixed for good once the app is filed and listed. The filing and every store refer to it.
        applicationId = "com.cdlishengmetal.app"
        minSdk = 26
        targetSdk = 36
        versionCode = setting("versionCode").toInt()
        versionName = setting("versionName")
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "SERVER_ORIGIN", quoted("server"))
        buildConfigField("String", "UPDATES", quoted("updates"))
        buildConfigField("String", "FILING", quoted("filing"))
        buildConfigField("String", "STORAGE", quoted("storage"))
    }

    flavorDimensions += "source"
    productFlavors {
        // Installed from the company website, updates itself.
        create("direct") { dimension = "source" }
        // For app stores, which deliver the updates.
        create("store") { dimension = "source" }
    }

    signingConfigs {
        // The company keeps this key. Without the variables a release is built unsigned.
        if (keystore != null) create("company") {
            storeFile = file(keystore)
            storePassword = System.getenv("LISHENG_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("LISHENG_KEY_ALIAS")
            keyPassword = System.getenv("LISHENG_KEY_PASSWORD")
        }
    }
    buildTypes {
        debug { applicationIdSuffix = ".dev"; versionNameSuffix = "-dev" }
        release {
            optimization { enable = true }
            signingConfig = signingConfigs.findByName("company")
        }
        // The release exactly as optimised, signed with a throwaway key so that it can be tried on a phone.
        create("trial") {
            initWith(getByName("release"))
            applicationIdSuffix = ".trial"
            versionNameSuffix = "-trial"
            signingConfig = signingConfigs.getByName("debug")
            matchingFallbacks += "release"
        }
    }

    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    // Lets the optimised build talk to the demo server that tests/phone.sh starts.
    if (setting("server").startsWith("https://localhost")) sourceSets["trial"].apply {
        manifest.srcFile("src/debug/AndroidManifest.xml")
        res.srcDir("src/debug/res")
    }
    // The privacy policy and terms are shared with the HarmonyOS app and the public pages.
    sourceSets["main"].assets.srcDir("../../legal")
    lint { warningsAsErrors = false; abortOnError = true; checkReleaseBuilds = false }
    testOptions { unitTests.isReturnDefaultValues = true }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.13.1")
    implementation("androidx.biometric:biometric:1.4.0")
    implementation("androidx.core:core-ktx:1.20.0")
    implementation("androidx.fragment:fragment:1.9.2")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.11.1")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("androidx.work:work-runtime:2.12.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517")

    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test.uiautomator:uiautomator:2.4.1")
}
