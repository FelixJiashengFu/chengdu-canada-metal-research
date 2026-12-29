package com.cdlishengmetal.app.data

import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.SecureRandom
import java.security.Signature
import java.security.UnrecoverableKeyException
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine
import org.json.JSONObject

/**
 * Fingerprint sign-in. The private key stays in the phone's secure hardware and signs only after
 * a fingerprint. Adding a new fingerprint to the phone destroys the key.
 */
class DeviceKey(private val activity: FragmentActivity, private val store: Store) {
    enum class Support { READY, NOT_ENROLLED, NONE }

    val support: Support
        get() = when (BiometricManager.from(activity).canAuthenticate(BIOMETRIC_STRONG)) {
            BiometricManager.BIOMETRIC_SUCCESS -> Support.READY
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> Support.NOT_ENROLLED
            else -> Support.NONE
        }
    val enabled get() = store.deviceKey != null && keys.containsAlias(ALIAS)

    private val keys = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    /** Returns false when the person closes the fingerprint window. */
    suspend fun enable(person: Person): Boolean {
        disable()
        val public = generate()
        try {
            // The first fingerprint proves that the key works on this phone before the server hears of it.
            confirm(signature(), "开启指纹登录") ?: return false.also { keys.deleteEntry(ALIAS) }
            val options = Api.call("passkey-options")
            val host = options.getString("host")
            val id = ByteArray(32).also(SecureRandom()::nextBytes)
            Api.call("passkey-add", JSONObject()
                .put("id", Passkey.url64(id))
                .put("client", Passkey.url64(Passkey.clientData("webauthn.create", options.getString("challenge"), Api.origin)))
                .put("authenticator", Passkey.url64(Passkey.registration(host, id, public)))
                .put("publicKey", Passkey.url64(public.encoded)).put("algorithm", -7)
                .put("label", "APP · ${Build.MANUFACTURER} ${Build.MODEL}".take(40)))
            store.deviceKey = SavedKey(Passkey.url64(id), person.id, person.name)
            return true
        } catch (error: Exception) {
            keys.deleteEntry(ALIAS)
            throw error
        }
    }

    suspend fun signIn(): Boolean {
        val id = store.deviceKey?.id ?: return false
        val signature = try {
            signature()
        } catch (_: KeyPermanentlyInvalidatedException) {
            disable(); throw Advice("手机里的指纹有变动，指纹登录已自动关闭。请用登录码登录后重新开启。")
        } catch (_: UnrecoverableKeyException) {
            disable(); throw Advice("指纹登录已失效，请用登录码登录后重新开启。")
        }
        val signer = confirm(signature, "登录立圣业务") ?: return false
        // The challenge lasts five minutes, so it is fetched after the fingerprint.
        val options = Api.call("passkey-challenge")
        val client = Passkey.clientData("webauthn.get", options.getString("challenge"), Api.origin)
        val authenticator = Passkey.assertion(options.getString("host"))
        signer.update(authenticator)
        signer.update(Passkey.sha256(client))
        try {
            Api.call("passkey-login", JSONObject().put("id", id).put("client", Passkey.url64(client))
                .put("authenticator", Passkey.url64(authenticator)).put("signature", Passkey.url64(signer.sign())))
        } catch (error: ApiError) {
            if (error.reason == "passkey_unknown") disable()
            throw error
        }
        return true
    }

    /** Also removes the public key from the server when `remove` is set and someone is signed in. */
    suspend fun remove() {
        store.deviceKey?.id?.let { id ->
            try {
                Api.call("passkey-remove", JSONObject().put("id", id))
            } catch (error: ApiError) {
                if (error.reason != "missing") throw error
            }
        }
        disable()
    }

    private fun disable() {
        store.deviceKey = null
        keys.deleteEntry(ALIAS)
    }

    private fun signature() = Signature.getInstance("SHA256withECDSA").apply {
        initSign(keys.getKey(ALIAS, null) as? PrivateKey ?: throw UnrecoverableKeyException())
    }

    private fun generate(): ECPublicKey {
        val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN)
            .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
            .setDigests(KeyProperties.DIGEST_SHA256)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true)
        if (Build.VERSION.SDK_INT >= 30) spec.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
        return KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore").run {
            initialize(spec.build())
            generateKeyPair().public as ECPublicKey
        }
    }

    private suspend fun confirm(signature: Signature, title: String): Signature? = suspendCancellableCoroutine { waiting ->
        val prompt = BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) =
                waiting.resume(result.cryptoObject?.signature)

            override fun onAuthenticationError(code: Int, words: CharSequence) = when (code) {
                BiometricPrompt.ERROR_NEGATIVE_BUTTON, BiometricPrompt.ERROR_USER_CANCELED, BiometricPrompt.ERROR_CANCELED,
                BiometricPrompt.ERROR_TIMEOUT -> waiting.resume(null)
                else -> waiting.resumeWithException(Advice(words.toString()))
            }
        })
        prompt.authenticate(BiometricPrompt.PromptInfo.Builder().setTitle(title).setSubtitle("请验证本机指纹")
            .setNegativeButtonText("取消").setAllowedAuthenticators(BIOMETRIC_STRONG).build(), BiometricPrompt.CryptoObject(signature))
        waiting.invokeOnCancellation { prompt.cancelAuthentication() }
    }

    private companion object { const val ALIAS = "lisheng-sign-in" }
}
