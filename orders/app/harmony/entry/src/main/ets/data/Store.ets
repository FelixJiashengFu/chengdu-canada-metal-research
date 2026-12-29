import { common } from '@kit.AbilityKit';
import { preferences } from '@kit.ArkData';

export interface Person {
  id: number;
  name: string;
  role: string;
  attendanceOnly?: boolean;
}

/** `id` is the server's name for the key. */
export interface SavedKey {
  id: string;
  person: number;
  name: string;
}

export const STORE = 'lisheng';

/** Choices kept on this phone, in the app's private folder. No customer data and no login code is written here. */
export class Store {
  private saved: preferences.Preferences;

  constructor(context: common.Context) {
    this.saved = preferences.getPreferencesSync(context.getApplicationContext(), { name: STORE });
  }

  private put(key: string, value: preferences.ValueType): void {
    this.saved.putSync(key, value);
    this.saved.flush();
  }

  /** Resolves once everything is on disk. */
  written(): Promise<void> {
    return this.saved.flush();
  }

  get consent(): number {
    return this.saved.getSync('consent', 0) as number;
  }

  set consent(value: number) {
    this.put('consent', value);
  }

  get locationConsent(): boolean {
    return this.saved.getSync('locationConsent', false) as boolean;
  }

  set locationConsent(value: boolean) {
    this.put('locationConsent', value);
  }

  /**
   * The value of the session cookie, or '' when nobody is signed in. Other apps cannot read this folder, the system
   * encrypts it, and the session ends after 14 days at most. The Android app keeps its cookie in the same way.
   */
  get session(): string {
    return this.saved.getSync('session', '') as string;
  }

  set session(value: string) {
    this.put('session', value);
  }

  /** Tells the background check which sign-in it has already announced as expired. */
  get signedInAt(): number {
    return this.saved.getSync('signedInAt', 0) as number;
  }

  set signedInAt(value: number) {
    this.put('signedInAt', value);
  }

  get person(): Person | null {
    const text = this.saved.getSync('person', '') as string;
    return text ? JSON.parse(text) as Person : null;
  }

  set person(value: Person | null) {
    this.put('person', value ? JSON.stringify(value) : '');
  }

  /** A phone holds one fingerprint key. It stays after signing out, so that it can sign the person in again. */
  get deviceKey(): SavedKey | null {
    const text = this.saved.getSync('key', '') as string;
    return text ? JSON.parse(text) as SavedKey : null;
  }

  set deviceKey(value: SavedKey | null) {
    this.put('key', value ? JSON.stringify(value) : '');
  }

  get workNotices(): boolean {
    return this.saved.getSync('workNotices', false) as boolean;
  }

  set workNotices(value: boolean) {
    this.put('workNotices', value);
  }

  /** Consent and reminders belong to the person who gave them. */
  forgetPerson(): void {
    this.person = null;
    this.locationConsent = false;
    this.workNotices = false;
  }
}
