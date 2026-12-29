package com.cdlishengmetal.app.data

import java.math.BigInteger
import java.nio.ByteBuffer
import java.security.MessageDigest
import java.security.interfaces.ECPublicKey
import java.util.Base64

/**
 * Builds the WebAuthn messages the server already understands. The app acts as the authenticator,
 * because most phones sold in China have no passkey provider for WebView.
 */
object Passkey {
    fun url64(bytes: ByteArray): String = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
    fun sha256(bytes: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(bytes)

    fun clientData(type: String, challenge: String, origin: String): ByteArray =
        """{"type":"$type","challenge":"${url64(challenge.toByteArray())}","origin":"$origin","crossOrigin":false}""".toByteArray()

    private const val PRESENT = 0x01
    private const val VERIFIED = 0x04
    private const val HAS_KEY = 0x40

    /** The counter stays at zero: a key that cannot leave secure hardware has no copies to detect. */
    private fun authenticator(host: String, flags: Int, extra: ByteArray = ByteArray(0)): ByteArray =
        ByteBuffer.allocate(37 + extra.size).put(sha256(host.toByteArray())).put(flags.toByte()).putInt(0).put(extra).array()

    fun registration(host: String, id: ByteArray, key: ECPublicKey): ByteArray {
        val point = byteArrayOf(0xa5.toByte(), 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 32) + key.w.affineX.fixed() +
            byteArrayOf(0x22, 0x58, 32) + key.w.affineY.fixed()
        val attested = ByteBuffer.allocate(18 + id.size + point.size)
            .put(ByteArray(16)).putShort(id.size.toShort()).put(id).put(point).array()
        return authenticator(host, PRESENT or VERIFIED or HAS_KEY, attested)
    }

    fun assertion(host: String): ByteArray = authenticator(host, PRESENT or VERIFIED)

    private fun BigInteger.fixed(): ByteArray {
        val bytes = toByteArray()
        return ByteArray(32).also { out ->
            val size = minOf(bytes.size, 32)
            bytes.copyInto(out, 32 - size, bytes.size - size)
        }
    }
}
