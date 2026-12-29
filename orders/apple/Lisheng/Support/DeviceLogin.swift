#if os(iOS)
import Foundation
import Security
import LocalAuthentication

/// Only after the user explicitly opts in on their own device.
enum DeviceLogin {
    private static var base: [String:Any] {
        [kSecClass as String:kSecClassGenericPassword,
         kSecAttrService as String:(Bundle.main.bundleIdentifier ?? "com.cdlishengmetal.work")+".signin",
         kSecAttrAccount as String:"employee"]
    }

    static var supported: Bool {
        LAContext().canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
    }

    static var configured: Bool {
        var query = base
        let context = LAContext()
        context.interactionNotAllowed = true
        query[kSecUseAuthenticationContext as String] = context
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        let result = SecItemCopyMatching(query as CFDictionary, nil)
        return result == errSecSuccess || result == errSecInteractionNotAllowed
    }

    static func save(_ code: String) throws {
        guard supported, let protection = SecAccessControlCreateWithFlags(
            nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .biometryCurrentSet, nil
        ) else { throw DeviceError.unavailable }
        var item = base
        item[kSecAttrAccessControl as String] = protection
        item[kSecValueData as String] = Data(code.utf8)
        guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else { throw DeviceError.unavailable }
    }

    static func unlock() async throws -> String {
        let context = LAContext()
        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil) else {
            throw DeviceError.unavailable
        }
        guard try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: "登录立圣业务系统") else {
            throw DeviceError.unavailable
        }
        var query = base
        query[kSecUseAuthenticationContext as String] = context
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data, let value = String(data: data, encoding: .utf8)
        else { throw DeviceError.unavailable }
        return value
    }

    static func forget() { SecItemDelete(base as CFDictionary) }
    private enum DeviceError: Error { case unavailable }
}
#endif
