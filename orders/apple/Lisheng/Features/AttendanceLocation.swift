import Foundation
import CoreLocation

enum AttendanceLocationError: LocalizedError {
    case denied, restricted, timeout, invalid, imprecise, busy

    var errorDescription: String? {
        switch self {
        case .denied: return "未获定位权限。请在系统设置中允许使用 App 期间访问位置。"
        case .restricted: return "设备限制了定位权限，请联系设备管理员。"
        case .timeout: return "定位超时，请移至开阔位置后重试。"
        case .invalid: return "未取得有效位置，请重新定位。"
        case .imprecise: return "定位误差过大，请开启精确位置并移至开阔处重试。"
        case .busy: return "正在定位，请稍候。"
        }
    }
}

@MainActor
protocol AttendanceLocating: AnyObject {
    func locate() async throws -> CLLocation
    func cancel()
}

/// No manager is created at launch. Each explicit tap gets a new, single-use manager.
@MainActor
final class AttendanceLocator: NSObject, CLLocationManagerDelegate, AttendanceLocating {
    private var manager: CLLocationManager?
    private var answer: CheckedContinuation<CLLocation, Error>?
    private var timer: Task<Void, Never>?
    private var asking = false
    private var requesting = false
    private var operation: UUID?

    func locate() async throws -> CLLocation {
        guard answer == nil else { throw AttendanceLocationError.busy }
        let token = UUID()
        return try await withTaskCancellationHandler {
            try Task.checkCancellation()
            return try await withCheckedThrowingContinuation { continuation in
                let fresh = CLLocationManager()
                manager = fresh
                operation = token
                answer = continuation
                fresh.desiredAccuracy = kCLLocationAccuracyBest
                fresh.delegate = self
                timer = Task { [weak self] in
                    do { try await Task.sleep(nanoseconds: 20_000_000_000) } catch { return }
                    guard self?.operation == token else { return }
                    self?.finish(.failure(AttendanceLocationError.timeout))
                }
                authorize(fresh)
            }
        } onCancel: {
            Task { @MainActor [weak self] in
                if self?.operation == token { self?.cancel() }
            }
        }
    }

    func cancel() { finish(.failure(CancellationError())) }

    private func authorize(_ current: CLLocationManager) {
        guard current === manager else { return }
        switch current.authorizationStatus {
        case .notDetermined:
            if !asking {
                asking = true
                current.requestWhenInUseAuthorization()
            }
        case .denied: finish(.failure(AttendanceLocationError.denied))
        case .restricted: finish(.failure(AttendanceLocationError.restricted))
        #if os(iOS)
        case .authorizedAlways, .authorizedWhenInUse: request(current)
        #else
        case .authorizedAlways: request(current)
        #endif
        @unknown default: finish(.failure(AttendanceLocationError.denied))
        }
    }

    private func request(_ current: CLLocationManager) {
        guard !requesting else { return }
        requesting = true
        current.requestLocation()
    }

    private func finish(_ result: Result<CLLocation, Error>) {
        guard let answer else { return }
        self.answer = nil
        timer?.cancel()
        timer = nil
        manager?.delegate = nil
        manager?.stopUpdatingLocation()
        manager = nil
        asking = false
        requesting = false
        operation = nil
        answer.resume(with: result)
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        Task { @MainActor [weak self] in self?.authorize(manager) }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        Task { @MainActor [weak self] in
            guard let self, manager === self.manager else { return }
            guard let fix = locations.last, CLLocationCoordinate2DIsValid(fix.coordinate),
                  fix.horizontalAccuracy.isFinite, fix.horizontalAccuracy > 0,
                  (-60...5).contains(fix.timestamp.timeIntervalSinceNow) else {
                finish(.failure(AttendanceLocationError.invalid))
                return
            }
            finish(.success(fix))
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        let denied = (error as? CLError)?.code == .denied
        Task { @MainActor [weak self] in
            guard let self, manager === self.manager else { return }
            finish(.failure(denied ? AttendanceLocationError.denied : AttendanceLocationError.invalid))
        }
    }
}
