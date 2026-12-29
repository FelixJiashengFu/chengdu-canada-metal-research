import XCTest
@testable import Lisheng

@MainActor
private final class SessionTransport: ConsoleTransport {
    var calls: [String] = []
    var invalidated = false
    var pauseRead: CheckedContinuation<Data, Error>?
    var account = Member(id: 8, name: "测试员工", role: "staff")
    var statusError: APIError?
    var loseActivation = false

    func send(_ action: String, data: Data) async throws -> Data {
        calls.append(action)
        switch action {
        case "activate":
            if loseActivation { throw APIError("no_answer") }
            return Data(#"{"ok":true}"#.utf8)
        case "login", "logout": return Data(#"{"ok":true}"#.utf8)
        case "status":
            if let statusError { throw statusError }
            return try JSONEncoder().encode(["me": account])
        case "overview":
            return try await withCheckedThrowingContinuation { pauseRead = $0 }
        default: throw APIError("sign_in")
        }
    }
    func invalidate() { invalidated = true }
}

final class SessionTests: XCTestCase {
    func testInvitationFormatAndFreshLocalCode() throws {
        let sample = String(repeating:"1",count:64)
        let url = Console.home.absoluteString
        let link = try XCTUnwrap(EmployeeInvitation(" \n" + url + "#join=" + sample + "\n"))
        XCTAssertEqual(link.ticket,sample)
        XCTAssertNil(EmployeeInvitation(url + "#setup=" + sample))
        XCTAssertNil(EmployeeInvitation(url + "#join=" + sample + "&extra=1"))
        XCTAssertNil(EmployeeInvitation("https://example.org/admin/#join=" + sample))
        XCTAssertNil(EmployeeInvitation(url + "#join=" + String(sample.dropLast())))
        XCTAssertNil(EmployeeInvitation(sample))
        let code = try link.makeCode()
        XCTAssertEqual(code.split(separator:"-").map(\.count),[8,8,8,8,8])
        XCTAssertNotNil(Console.normalize(code))
    }

    @MainActor
    func testUnsentEnrollmentAndAmbiguousWriteAreHandledDifferently() async {
        for reason in [URLError.Code.cannotConnectToHost,.dnsLookupFailed,.cannotFindHost,.notConnectedToInternet,.dataNotAllowed] {
            XCTAssertEqual(LiveService.connectionIssue(reason,read:false).code,"offline")
        }
        XCTAssertEqual(LiveService.connectionIssue(.timedOut,read:false).code,"no_answer")
        XCTAssertEqual(LiveService.connectionIssue(.networkConnectionLost,read:false).code,"no_answer")
        XCTAssertEqual(LiveService.connectionIssue(.timedOut,read:true).code,"network")
        var step = AppSession.EnrollmentStep.ready
        step.receive(.refused)
        XCTAssertEqual(step,.ready)
        step.receive(.verifyCode)
        XCTAssertEqual(step,.verify)
        step.receive(.refused)
        XCTAssertEqual(step,.verify)
        step.receive(.invalidCode)
        XCTAssertEqual(step,.retry)
        step.receive(.verifyCode)
        XCTAssertEqual(step,.verify)
    }

    @MainActor
    func testEmployeeActivationNeedsConfirmationAfterLostReply() async throws {
        let service = SessionTransport()
        service.loseActivation = true
        let session = AppSession(makeTransport:{service})
        let link = try XCTUnwrap(EmployeeInvitation(Console.home.absoluteString+"#join="+String(repeating:"2",count:64)))
        let code = try link.makeCode()
        let first = await session.login(code:code,invitation:link)
        XCTAssertEqual(first,.verifyCode)
        XCTAssertNil(session.user)
        XCTAssertEqual(service.calls,["activate"])
        let second = await session.login(code:code)
        XCTAssertEqual(second,.signedIn)
        XCTAssertEqual(service.calls,["activate","login","status"])
        XCTAssertThrowsError(try Console.validate("activate",user:service.account))
    }

    @MainActor
    func testStaffDemoCanWorkWithoutTeamPermissions() async throws {
        let session = AppSession(makeTransport:{ XCTFail("Unexpected live connection"); return SessionTransport() })
        session.startDemo(.staff)
        let member = try XCTUnwrap(session.user)
        XCTAssertFalse(member.attendanceOnly)
        XCTAssertFalse(member.isOwner)
        let visible:MembersResponse = try await session.request("members")
        XCTAssertFalse(visible.members.contains(where:\.attendanceOnly))
        let overview:Overview = try await session.request("overview")
        XCTAssertGreaterThan(overview.active,0)
        XCTAssertThrowsError(try Console.validate("attendance-site-save",user:member))
        let store = AttendanceStore(session:session,user:member)
        await store.appear()
        XCTAssertTrue(store.loaded)
        XCTAssertTrue(store.sites.allSatisfy { $0.latitude == nil && $0.longitude == nil })
        let export = await store.exportCSV()
        XCTAssertNil(export)
    }

    func testMemberFlagsAndRoleBoundaries() throws {
        let member = try JSONDecoder().decode(Member.self,from:Data(
            #"{"id":1,"name":"同事","role":"staff","attendanceOnly":1,"active":1,"joined":0}"#.utf8))
        XCTAssertFalse(member.joined)
        XCTAssertTrue(member.attendanceOnly)
        XCTAssertFalse(member.isOwner)
        let staff = Member(id:2,name:"业务同事",role:"staff")
        XCTAssertThrowsError(try Console.validate("attendance-site-save",user:staff))
        XCTAssertThrowsError(try Console.validate("invite",user:staff))
        XCTAssertNoThrow(try Console.validate("deals",user:staff))
        let clock = Member(id:1,name:"员工",role:"staff",attendanceOnly:true)
        for action in Console.actions.subtracting(Console.personal) {
            XCTAssertThrowsError(try Console.validate(action,user:clock))
        }
        XCTAssertNoThrow(try Console.validate("attendance-punch",user:clock))
        XCTAssertThrowsError(try Console.validate("status", user:Member(id:3,name:"已停用",role:"staff",active:false)))
    }

    func testDatesCurrencyAndValidation() throws {
        XCTAssertEqual(LS.day(Date(timeIntervalSince1970: 16 * 3600)), "1970-01-02")
        XCTAssertNil(LS.date("2026-02-29"))
        XCTAssertEqual(LS.day(try XCTUnwrap(LS.date("2028-02-29"))), "2028-02-29")
        XCTAssertEqual(LS.money(-123456, "CAD"), "−CA$1,234.56")
        XCTAssertEqual(LS.money(8, "CNY"), "¥0.08")
        XCTAssertEqual(LS.money(0, "USD"), "US$0.00")
        let grouped = Array(repeating:"AbCdeF01", count:5).joined(separator:"- \n")
        XCTAssertEqual(Console.normalize(grouped), String(repeating:"abcdef01",count:5))
        XCTAssertNil(Console.normalize(String(repeating:"ａ",count:40)))
        XCTAssertNil(Console.normalize(" "))
    }

    @MainActor
    func testTransportURLsAndUncertainWrites() async throws {
        let request = try LiveService.request("overview",data:Data("{}".utf8))
        XCTAssertEqual(request.httpMethod,"POST")
        XCTAssertEqual(request.url?.absoluteString, Console.host.absoluteString + "/api/admin/overview")
        XCTAssertEqual(request.mainDocumentURL,Console.home)
        XCTAssertThrowsError(try LiveService.request("unknown",data:Data()))
        for (code,read,expected) in [(401,true,"sign_in"),(429,true,"too_many"),(503,true,"unavailable"),(503,false,"no_answer"),(409,false,"stale")] {
            XCTAssertThrowsError(try LiveService.decode(Data(#"{"error":"stale"}"#.utf8),status:code,read:read)) {
                XCTAssertEqual(($0 as? APIError)?.code, expected)
            }
        }
    }

    @MainActor
    func testSignInOnlyAfterAccountConfirmation() async throws {
        let service = SessionTransport()
        let session = AppSession(makeTransport:{service})
        await session.login(code:"wrong")
        XCTAssertTrue(service.calls.isEmpty)
        service.account = Member(id:2,name:"已停用",role:"staff",active:false)
        await session.login(code:String(repeating:"b",count:40))
        XCTAssertNil(session.user)
        XCTAssertEqual(service.calls,["login","status"])
        XCTAssertTrue(service.invalidated)
        XCTAssertNotNil(session.loginMessage)
        XCTAssertFalse(session.signingIn)
    }

    @MainActor
    func testExpiryResetsStateAndDemoNeverConnects() async throws {
        let service = SessionTransport()
        let session = AppSession(makeTransport:{service})
        await session.login(code:String(repeating:"b",count:40))
        let signedIn = session.identity
        XCTAssertEqual(session.user,service.account)
        do {
            let _: MembersResponse = try await session.request("members")
            XCTFail("Expected the expired session to be signed out")
        } catch { XCTAssertEqual((error as? APIError)?.code,"sign_in") }
        XCTAssertNil(session.user)
        XCTAssertNotEqual(session.identity,signedIn)
        XCTAssertTrue(service.invalidated)
        session.startDemo()
        let overview: Overview = try await session.request("overview")
        XCTAssertGreaterThan(overview.recentDeals.count,0)
        session.signOut()
        session.startDemo(.employee)
        XCTAssertEqual(service.calls,["login","status","members"])
        XCTAssertEqual(session.revision,0)
        XCTAssertTrue(session.user?.attendanceOnly == true)
    }

    @MainActor
    func testReturnFromBackgroundPreservesDraftDuringOutageAndChecksRole() async throws {
        let service = SessionTransport()
        let session = AppSession(makeTransport:{service})
        await session.login(code:String(repeating:"c",count:40))
        let identity = session.identity
        service.statusError = APIError("offline")
        await session.verifyOnReturn()
        XCTAssertEqual(session.identity,identity)
        XCTAssertEqual(session.user,service.account)
        service.statusError = nil
        service.account = Member(id:service.account.id,name:"已调整",role:"staff",attendanceOnly:true)
        await session.verifyOnReturn()
        XCTAssertNil(session.user)
        XCTAssertNotEqual(session.identity,identity)
        session.startDemo()
        let calls = service.calls.filter { $0 == "status" }.count
        await session.verifyOnReturn()
        XCTAssertEqual(service.calls.filter { $0 == "status" }.count,calls)
    }

    @MainActor
    func testLateReplyCannotEndNextSession() async throws {
        let service = SessionTransport()
        let session = AppSession(makeTransport:{service})
        await session.login(code:String(repeating:"a",count:40))
        let read = Task { try await session.request("overview",as:Overview.self) }
        for _ in 0..<100 where service.pauseRead == nil { await Task.yield() }
        let continuation = try XCTUnwrap(service.pauseRead)
        session.signOut()
        session.startDemo(.employee)
        let next = session.identity
        continuation.resume(throwing:APIError("sign_in"))
        do { _ = try await read.value; XCTFail("Late reply was accepted") }
        catch { XCTAssertTrue(error is CancellationError) }
        XCTAssertTrue(session.isDemo)
        XCTAssertEqual(next,session.identity)
        XCTAssertTrue(session.user?.attendanceOnly == true)
    }

    @MainActor
    func testCustomerSnapshotPreservesOriginalFieldsOnRetry() async throws {
        let session = AppSession(makeTransport:{ XCTFail("A demo must never connect"); return SessionTransport() })
        session.startDemo()
        var info = ClientRecord.Info.blank
        info.name = " 测试联系人 "
        info.address = "一号楼\n二层"
        info.notes = "第一行\n第二行"
        let first = try ClientSubmission(info,contacts:[],record:nil,key:UUID())
        let saved = try await session.request("customer-save",first.payload,as:SalesCreatedID.self)
        info.name = "改名后"
        let repeated = try await session.request("customer-save",first.payload,as:SalesCreatedID.self)
        XCTAssertEqual(repeated.id,saved.id)
        XCTAssertEqual(repeated.repeated,true)
        let profile:CustomerProfile = try await session.request("customer",["id":repeated.id])
        XCTAssertEqual(profile.customer.details.name,"测试联系人")
        XCTAssertEqual(profile.customer.details.address,"一号楼 二层")
        XCTAssertEqual(profile.customer.details.notes,info.notes)
        info.name = String(repeating:"张",count:61)
        XCTAssertThrowsError(try info.fields([]))
        info.name = "同事"
        info.notes = String(repeating:"🧰",count:501)
        XCTAssertThrowsError(try info.fields([]))
    }
    private struct SalesCreatedID: Decodable { let id: Int; let repeated: Bool? }
}
