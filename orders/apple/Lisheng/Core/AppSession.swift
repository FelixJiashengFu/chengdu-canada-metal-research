import Foundation
import SwiftUI
import Security

enum Console {
    static let host = URL(string: "https://lisheng-rfq.molastria.workers.dev")!
    static let home = host.appendingPathComponent("admin", isDirectory: true)
    static let help = URL(string: "https://github.com/FelixJiashengFu/chengdu-canada-metal-research/blob/main/orders/APP.md")!

    static func view(_ route: String) -> URL {
        var parts = URLComponents(url: home, resolvingAgainstBaseURL: false)!
        parts.fragment = "/" + route
        return parts.url ?? home
    }

    static let personal: Set<String> = ["status", "logout", "members", "attendance", "attendance-status", "attendance-punch"]
    static let manager: Set<String> = ["attendance-site-save", "invite"]
    static let read: Set<String> = [
        "status", "overview", "list", "detail", "deals", "deal", "members", "customers", "customer", "quote",
        "settings", "report", "attendance", "attendance-status"
    ]
    static let actions = read.union(manager).union([
        "login", "activate", "logout", "update", "convert", "deal-new", "deal-save", "deal-follow", "deal-move",
        "customer-save", "quote-save", "quote-move", "payment-add", "attendance-punch"
    ])

    static func normalize(_ input: String) -> String? {
        let clean = input.lowercased().filter { !$0.isWhitespace && $0 != "-" }
        return clean.utf8.count == 40 && clean.allSatisfy { $0.isASCII && $0.isHexDigit } ? clean : nil
    }

    static func validate(_ action: String, user: Member) throws {
        guard actions.contains(action), action != "login", action != "activate" else { throw APIError("invalid_fields") }
        guard user.active, user.joined else { throw APIError("sign_in") }
        if user.attendanceOnly && !personal.contains(action) { throw APIError("attendance_only") }
        if manager.contains(action) && !user.isOwner { throw APIError("owner_only") }
    }
}

/// Only an employee link issued by this console is eligible for native onboarding.
/// Keep the one-time code in memory. Never open or post data to a pasted destination.
struct EmployeeInvitation {
    let ticket: String

    init?(_ input: String) {
        let prefix = Console.home.absoluteString + "#join="
        let link = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard link.hasPrefix(prefix) else { return nil }
        let token = link.dropFirst(prefix.count)
        guard token.utf8.count == 64,
              token.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }) else { return nil }
        ticket = String(token)
    }

    func makeCode() throws -> String {
        var bytes = [UInt8](repeating:0,count:20)
        guard SecRandomCopyBytes(kSecRandomDefault,20,&bytes) == errSecSuccess else { throw APIError("unavailable") }
        return stride(from:0,to:20,by:4).map { index in
            bytes[index..<(index+4)].map { String(format:"%02x",$0) }.joined()
        }.joined(separator:"-")
    }
}

enum DemoRole: String, CaseIterable {
    case employee, staff, owner
    var label: String {
        switch self { case .employee: "员工演示"; case .staff: "业务同事演示"; case .owner: "负责人演示" }
    }
    var symbol: String {
        switch self { case .employee: "clock.fill"; case .staff: "briefcase.fill"; case .owner: "person.2.fill" }
    }
    var detail: String {
        switch self {
        case .employee: "上下班打卡与个人记录"
        case .staff: "询价、业务单、报价与收款"
        case .owner: "团队考勤、地点管理与业务统计"
        }
    }
}

extension Member {
    var demoRole: DemoRole { attendanceOnly ? .employee : isOwner ? .owner : .staff }
}

private final class ConsoleDelegate: NSObject, URLSessionTaskDelegate {
    // Never forward a POST or account data to an unexpected redirect.
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@MainActor
protocol ConsoleTransport: AnyObject {
    func send(_ action: String, data: Data) async throws -> Data
    func invalidate()
}

@MainActor
final class LiveService: ConsoleTransport {
    private let connection: URLSession

    init() {
        let config = URLSessionConfiguration.ephemeral
        config.urlCache = nil
        config.urlCredentialStorage = nil
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        config.timeoutIntervalForRequest = 20
        config.timeoutIntervalForResource = 40
        config.waitsForConnectivity = false
        connection = URLSession(configuration: config, delegate: ConsoleDelegate(), delegateQueue: nil)
    }

    func invalidate() { connection.invalidateAndCancel() }

    static func request(_ action: String, data: Data) throws -> URLRequest {
        guard Console.actions.contains(action) else { throw APIError("invalid_fields") }
        let url = Console.host.appendingPathComponent("api/admin").appendingPathComponent(action)
        var request = URLRequest(url: url)
        request.mainDocumentURL = Console.home
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue(Console.host.absoluteString, forHTTPHeaderField: "Origin")
        request.setValue("1", forHTTPHeaderField: "X-Lisheng-Console")
        request.httpBody = data
        return request
    }

    func send(_ action: String, data: Data) async throws -> Data {
        #if os(macOS)
        // The local Mac preview is deliberately offline, even if a live action is called.
        throw APIError("demo")
        #else
        let read = Console.read.contains(action) || action == "login"
        let request = try Self.request(action, data: data)
        do {
            let (bytes, response) = try await connection.data(for: request)
            guard let http = response as? HTTPURLResponse, http.url?.host == Console.host.host,
                  http.url?.scheme == "https" else { throw APIError("invalid_response") }
            return try Self.decode(bytes, status: http.statusCode, read: read)
        } catch let e as URLError {
            if e.code == .cancelled { throw CancellationError() }
            throw Self.connectionIssue(e.code, read:read)
        }
        #endif
    }

    static func connectionIssue(_ failure: URLError.Code, read:Bool) -> APIError {
        switch failure {
        case .notConnectedToInternet, .cannotFindHost, .dnsLookupFailed, .cannotConnectToHost,
             .internationalRoamingOff, .dataNotAllowed:
            return APIError("offline")
        default:
            // A timeout or a dropped connection might follow a server-side write.
            return APIError(read ? "network" : "no_answer")
        }
    }

    static func decode(_ data: Data, status: Int, read: Bool) throws -> Data {
        if status == 401 { throw APIError("sign_in") }
        if status == 429 { throw APIError("too_many") }
        guard (200...299).contains(status) else {
            let payload = (try? JSONSerialization.jsonObject(with: data)) as? [String:Any]
            if status >= 500 { throw APIError(read ? "unavailable" : "no_answer") }
            throw APIError(payload?["error"] as? String ?? "invalid_response",
                           number: payload?["number"] as? String, id: payload?["id"] as? Int,
                           name: payload?["name"] as? String, company: payload?["company"] as? String)
        }
        return data
    }
}

@MainActor
final class AppSession: ObservableObject {
    @Published private(set) var user: Member?
    @Published private(set) var isDemo = false
    @Published private(set) var signingIn = false
    @Published var loginMessage: String?
    @Published private(set) var revision = 0
    @Published private(set) var identity = UUID()

    private var epoch = UUID()
    private var demo: DemoBackend?
    private var transport: ConsoleTransport?
    private var rechecking = false
    private let makeTransport: () -> ConsoleTransport

    init(makeTransport: @escaping @MainActor () -> ConsoleTransport = { LiveService() }) {
        self.makeTransport = makeTransport
    }

    func startDemo(_ role: DemoRole = .owner) {
        guard !signingIn, user == nil else { return }
        reset()
        let store = DemoBackend()
        demo = store
        isDemo = true
        loginMessage = nil
        user = store.members.first { $0.demoRole == role }
    }

    enum SignInResult: Equatable {
        case signedIn, refused, verifyCode, invalidCode, interrupted
    }

    enum EnrollmentStep {
        case ready, verify, retry

        mutating func receive(_ result: SignInResult) {
            if result == .verifyCode { self = .verify }
            // A server rejection of the saved code, not a second connection error,
            // allows the employee to explicitly retry the original invitation.
            else if self == .verify && result == .invalidCode { self = .retry }
        }
    }

    // nil is a device unlock or a test transport. Only a manual sign-in changes the saved account.
    @discardableResult
    func login(code: String, useBiometrics: Bool? = nil, invitation: EmployeeInvitation? = nil) async -> SignInResult {
        guard !signingIn, user == nil else { return .interrupted }
        guard let normalized = Console.normalize(code) else {
            loginMessage = "请输入开通时保存的完整登录码，可保留短横线。"
            return .invalidCode
        }
        reset()
        loginMessage = nil
        signingIn = true
        let current = epoch
        let service = makeTransport()
        transport = service
        var accepted = false
        defer { if current == epoch { signingIn = false } }
        do {
            var body = ["code":normalized]
            body["ticket"] = invitation?.ticket
            let reply: ReplyOK = try await fetch(service, invitation == nil ? "login" : "activate", body)
            guard reply.ok else { throw APIError("login_code") }
            accepted = true
            let status: SessionStatus = try await fetch(service, "status", [:])
            guard current == epoch, !Task.isCancelled else { throw CancellationError() }
            guard status.me.active, status.me.joined else { throw APIError("sign_in") }
            #if os(iOS)
            if let useBiometrics, service is LiveService {
                DeviceLogin.forget()
                if useBiometrics {
                    do { try DeviceLogin.save(normalized) }
                    catch { loginMessage = "登录成功，但未能启用生物识别。下次仍需使用登录码。" }
                }
            }
            #endif
            user = status.me
            return .signedIn
        } catch {
            guard current == epoch else { return .interrupted }
            reset()
            let issue = (error as? APIError)?.code
            if invitation != nil && (accepted || issue == "no_answer" || issue == "invalid_response" || error is CancellationError) {
                loginMessage = "开通结果待核实，请用刚保存的登录码登录。"
                return .verifyCode
            }
            if error is CancellationError { return .interrupted }
            loginMessage = error.localizedDescription
            return issue == "login_code" ? .invalidCode : .refused
        }
    }

    private func reset() {
        epoch = UUID()
        transport?.invalidate()
        transport = nil
        demo = nil
        user = nil
        signingIn = false
        rechecking = false
        isDemo = false
        revision = 0
        identity = UUID()
    }

    /// A colleague may have been disabled or reassigned while the app was in the background.
    /// A transient network error should not throw away an unfinished local form.
    func verifyOnReturn() async {
        guard let member = user, !isDemo, !rechecking else { return }
        let current = epoch
        rechecking = true
        defer { if current == epoch { rechecking = false } }
        do {
            let response: SessionStatus = try await request("status")
            guard current == epoch, !Task.isCancelled else { return }
            let updated = response.me
            guard updated.active, updated.joined, updated.id == member.id,
                  updated.role == member.role, updated.attendanceOnly == member.attendanceOnly else {
                signOut()
                loginMessage = "账号权限已变化，请重新登录。"
                return
            }
            if user != updated { user = updated }
        } catch {
            // request handles an expired session. The server checks permissions on every write.
        }
    }

    func signOut() {
        let previous = transport
        transport = nil
        reset()
        loginMessage = nil
        #if os(iOS)
        if previous is LiveService { DeviceLogin.forget() }
        #endif
        guard let previous else { return }
        let current = epoch
        // Clear the UI immediately, then revoke the old ephemeral session.
        Task {
            defer { previous.invalidate() }
            do { _ = try await previous.send("logout", data: Data("{}".utf8)) }
            catch {
                if current == epoch && user == nil {
                    loginMessage = "已退出本机，网络未能确认服务器注销。"
                }
            }
        }
    }

    private func fetch<T: Decodable>(_ service: ConsoleTransport, _ action: String, _ body: [String:Any]) async throws -> T {
        let data = try JSONSerialization.data(withJSONObject: body)
        let reply = try await service.send(action, data: data)
        do { return try JSONDecoder().decode(T.self, from: reply) }
        catch { throw APIError(Console.read.contains(action) || action == "login" ? "invalid_response" : "no_answer") }
    }

    func request<T: Decodable>(_ action: String, _ body: [String:Any] = [:], as type: T.Type = T.self) async throws -> T {
        guard let member = user else { throw APIError("sign_in") }
        try Console.validate(action, user: member)
        try Task.checkCancellation()
        let current = epoch
        do {
            let value: T
            if let demo {
                let mock = try demo.response(action, body, user: member)
                let data = try JSONSerialization.data(withJSONObject: mock)
                value = try JSONDecoder().decode(T.self, from: data)
            } else if let transport {
                value = try await fetch(transport, action, body)
            } else {
                throw APIError("sign_in")
            }
            guard current == epoch else { throw CancellationError() }
            if !Console.read.contains(action) { revision &+= 1 }
            return value
        } catch {
            guard current == epoch else { throw CancellationError() }
            if let api = error as? APIError, api.code == "sign_in" {
                reset()
                loginMessage = api.localizedDescription
            }
            throw error
        }
    }
}
