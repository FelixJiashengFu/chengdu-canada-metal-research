import { util } from '@kit.ArkTS';
import { systemDateTime } from '@kit.BasicServicesKit';
import { Advice, Api, ApiError, explain } from './Api';
import { Locator } from './Locator';
import { Person } from './Store';

const HOUR = 3_600_000;

/** The working day follows Chengdu, wherever the phone is. The result looks like 2026-12-29T08:20:00.000Z. */
export const chengdu = (milliseconds: number): string => new Date(milliseconds + 8 * HOUR).toISOString();
/** 12-29 08:20 */
export const moment = (seconds: number): string => chengdu(seconds * 1000).slice(5, 16).replace('T', ' ');

/** Months are written as 2026-12, so they sort like text. */
export function addMonths(month: string, count: number): string {
  const first = new Date(month + '-01T00:00:00Z');
  first.setUTCMonth(first.getUTCMonth() + count);
  return first.toISOString().slice(0, 7);
}

export function duration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return hours > 0 ? `${hours} 小时 ${minutes} 分` : `${minutes} 分钟`;
}

export interface Site {
  id: number;
  name: string;
  radius: number;
  active?: boolean;
}
export interface Stop {
  id: number;
  name: string;
  distance: number;
  accuracy: number;
}
export interface Shift {
  id: number;
  day: string;
  clockIn: number;
  clockOut: number | null;
  inSite: Stop;
  outSite: Stop | null;
}

interface Status {
  now: number;
  open: Shift | null;
  sites: Site[];
}
interface Summary {
  seconds: number;
}
interface History extends Status {
  rows: Shift[];
  summary: Summary;
  next: number | null;
}
interface Receipt extends Status {
  row: Shift;
  repeated: boolean;
}

/** The server refuses anything less exact than this. */
export const accuracy = (site: Site): number => Math.min(100, site.radius);

export enum Tone { PLAIN, GOOD, BAD }

export interface Note {
  text: string;
  tone: Tone;
}

interface Punch {
  key: string;
  id: string;
  /** The shift to end, or null for a new one. */
  shift: number | null;
}

/** Answers after which it is not certain whether a punch was recorded. */
const UNCLEAR = ['no_answer', 'unavailable', 'shift_changed', 'already_in', 'not_clocked_in', 'punch_conflict', 'site_missing'];

/** Counts on while the phone sleeps and does not change when someone sets the clock. */
const elapsed = (): number => systemDateTime.getUptime(systemDateTime.TimeType.STARTUP);

/** Clocking in and out, and the person's own shifts. The rules match the web page. */
@ObservedV2
export class Attendance {
  @Trace loaded: boolean = false;
  @Trace open: Shift | null = null;
  @Trace sites: Site[] = [];
  @Trace site: Site | null = null;
  @Trace note: Note | null = null;
  @Trace working: boolean = false;
  /** A punch was sent and no clear answer came back. Nothing more is sent until the server has been asked. */
  @Trace uncertain: boolean = false;

  @Trace month: string = '';
  @Trace shifts: Shift[] = [];
  @Trace seconds: number = 0;
  @Trace more: number | null = null;
  @Trace reading: boolean = false;
  /** Why the list may be out of date. */
  @Trace listProblem: string = '';

  private locator: Locator;
  private person: Person;
  /** Whether this person is still signed in and has the app open. */
  private present: () => boolean;
  private last: Punch | null = null;
  private clockOffset: number = Date.now() - elapsed();
  /** Only the latest request may change what is shown. */
  private turn: number = 0;

  constructor(locator: Locator, person: Person, present: () => boolean) {
    this.locator = locator;
    this.person = person;
    this.present = present;
    this.month = this.thisMonth();
  }

  now(): number {
    return elapsed() + this.clockOffset;
  }

  thisMonth(): string {
    return chengdu(this.now()).slice(0, 7);
  }

  choose(site: Site): void {
    this.site = site;
    this.note = null;
  }

  refresh(): void {
    if (!this.working) {
      this.read(this.month);
    }
  }

  show(month: string): void {
    if (!this.working && month <= this.thisMonth()) {
      this.read(month);
    }
  }

  loadMore(): void {
    if (this.more !== null) {
      this.read(this.month, this.more);
    }
  }

  private async read(month: string, before?: number): Promise<void> {
    const turn = ++this.turn;
    this.reading = true;
    try {
      const today = chengdu(this.now()).slice(0, 10);
      const last = new Date(Date.parse(addMonths(month, 1) + '-01T00:00:00Z') - 24 * HOUR).toISOString().slice(0, 10);
      const body: Record<string, Object> = { 'member': this.person.id, 'from': month + '-01', 'to': last > today ? today : last };
      if (before !== undefined) {
        body['before'] = before;
      }
      const data = await Api.call<History>('attendance', body);
      if (turn !== this.turn) {
        return;
      }
      this.shifts = before === undefined ? data.rows : this.shifts.concat(data.rows);
      this.month = month;
      this.listProblem = '';
      this.seconds = data.summary.seconds;
      this.more = data.next;
      const asked = this.uncertain;
      const open = data.open?.id ?? null;
      // The punch without an answer did arrive, so its number must not be used for another one.
      if (this.last && (this.last.shift === null ? open !== null : open !== this.last.shift)) {
        this.last = null;
      }
      this.apply(data);
      if (asked) {
        this.note = { text: `已核对服务器记录，当前${this.open ? '在岗' : '未在岗'}。确认没有登记后再打卡。`, tone: Tone.PLAIN };
      } else if (this.note?.tone === Tone.BAD) {
        this.note = null;
      }
    } catch (error) {
      if (turn === this.turn) {
        // The receipt of a punch stays. The next tap would otherwise start the opposite punch.
        if (this.note?.tone === Tone.GOOD) {
          this.listProblem = explain(error as Error);
        } else {
          this.note = { text: explain(error as Error), tone: Tone.BAD };
        }
      }
    } finally {
      if (turn === this.turn) {
        this.reading = false;
      }
    }
  }

  private apply(data: Status): void {
    this.clockOffset = data.now * 1000 - elapsed();
    this.open = data.open;
    // The owner also receives sites that are switched off.
    this.sites = data.sites.filter((site: Site) => site.active !== false);
    const wanted = this.site?.id ?? this.open?.inSite.id;
    this.site = this.sites.find((site: Site) => site.id === wanted) ?? (this.sites.length === 1 ? this.sites[0] : null);
    this.loaded = true;
    this.uncertain = false;
  }

  /** `leaving` is the shift the person saw when agreeing to clock out, or null to clock in. */
  async punch(leaving: Shift | null): Promise<void> {
    const place = this.site;
    if (!place || this.working || this.uncertain) {
      return;
    }
    this.turn++;
    this.reading = false;
    this.working = true;
    let sent = false;
    let done = false;
    try {
      this.note = { text: '正在获取本次位置…', tone: Tone.PLAIN };
      const spot = await this.locator.current(Math.min(30, accuracy(place)));
      if (!this.present()) {
        this.note = { text: '定位已停止。请保持 APP 在前台，再点一次。', tone: Tone.PLAIN };
        return;
      }
      if (spot.accuracy > accuracy(place)) {
        throw new Advice(`定位误差约 ${Math.ceil(spot.accuracy)} 米，精度不足，没有打卡。请开启精确定位，或到开阔位置再试。`);
      }
      // Repeating a punch after a lost answer reuses its number, so the server records it once.
      const kind = leaving ? 'out' : 'in';
      const key = `${kind}:${leaving?.id}:${place.id}`;
      const current: Punch = this.last?.key === key ? this.last : { key: key, id: util.generateRandomUUID(), shift: leaving ? leaving.id : null };
      this.last = current;
      this.note = { text: '定位完成，等待服务器确认…', tone: Tone.PLAIN };
      const position: Record<string, number> = { 'latitude': spot.latitude, 'longitude': spot.longitude, 'accuracy': spot.accuracy };
      const body: Record<string, Object> = { 'kind': kind, 'siteId': place.id, 'requestId': current.id, 'location': position };
      if (leaving) {
        body['shiftId'] = leaving.id;
      }
      sent = true;
      const answer = await Api.call<Receipt>('attendance-punch', body);
      this.last = null;
      this.apply(answer);
      const row = answer.row;
      done = true;
      if (answer.repeated && (leaving ? this.open !== null : this.open?.id !== row.id)) {
        this.note = { text: '上次请求已经登记，当前班次已变化。请核对记录，没有新增打卡。', tone: Tone.PLAIN };
        return;
      }
      const at = chengdu((leaving && row.clockOut ? row.clockOut : row.clockIn) * 1000).slice(11, 19);
      const stop = leaving && row.outSite ? row.outSite : row.inSite;
      this.note = {
        text: `${leaving ? '下班' : '上班'}打卡成功 · ${at} · ${stop.name}${answer.repeated ? '（此前已登记）' : ''}`, tone: Tone.GOOD
      };
    } catch (error) {
      const failure = error instanceof ApiError ? error as ApiError : null;
      this.uncertain = sent && failure !== null && UNCLEAR.includes(failure.reason);
      this.note = {
        text: sent && failure?.unanswered ? '没有收到确认，可能已经登记。请先点「核对本次打卡」。' : explain(error as Error), tone: Tone.BAD
      };
    } finally {
      this.working = false;
      if (done) {
        this.read(this.thisMonth());
      }
    }
  }
}
