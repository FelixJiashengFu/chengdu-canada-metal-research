import { AppModel } from '../AppModel';
import { accuracy, addMonths, Attendance, chengdu, duration, moment, Shift, Site, Stop, Tone } from '../data/Attendance';
import { BigButton, Card, Hint, Ink, Link, Notice, QuietButton, Title } from './Theme';

@ComponentV2
export struct ClockPage {
  private model: AppModel = AppModel.current;

  aboutToAppear(): void {
    this.model.session?.attendance.refresh();
  }

  build() {
    List({ space: 12 }) {
      if (this.model.session) {
        ListItem() {
          PunchPanel({ attendance: this.model.session.attendance, name: this.model.session.person.name })
        }
        if (this.model.session.person.role === 'owner') {
          ListItem() {
            QuietButton({ text: '团队考勤与打卡地点', press: () => this.model.openOffice('attendance') })
          }
        }
        ListItem() {
          MonthPanel({ attendance: this.model.session.attendance })
        }
        ForEach(this.model.session.attendance.shifts, (shift: Shift) => {
          ListItem() {
            ShiftPanel({ shift: shift })
          }
        }, (shift: Shift) => `${shift.id}:${shift.clockOut}`)
        if (this.model.session.attendance.more !== null) {
          ListItem() {
            QuietButton({
              text: '载入更多',
              ready: !this.model.session.attendance.reading,
              press: () => this.model.session?.attendance.loadMore()
            })
          }
        }
      }
    }
    .width('100%')
    .height('100%')
    .padding({ left: 16, right: 16 })
    .contentStartOffset(16)
    .contentEndOffset(16)
    .scrollBar(BarState.Off)
  }
}

@ComponentV2
struct PunchPanel {
  @Require @Param attendance: Attendance;
  @Param name: string = '';
  @Local now: string = '';
  private model: AppModel = AppModel.current;
  private timer: number = -1;

  aboutToAppear(): void {
    this.tick();
    this.timer = setInterval(() => this.tick(), 500);
  }

  aboutToDisappear(): void {
    clearInterval(this.timer);
  }

  private tick(): void {
    this.now = chengdu(this.attendance.now());
  }

  private async press(): Promise<void> {
    const open = this.attendance.open;
    if (open && !await this.model.ask('确认下班打卡',
      `上班时间 ${moment(open.clockIn)}。将在「${this.attendance.site?.name}」定位下班。`, '确认下班')) {
      return;
    }
    if (await this.model.askForLocation()) {
      this.attendance.punch(open);
    }
  }

  build() {
    Card({ inset: 0 }) {
      Column({ space: 4 }) {
        Row() {
          Text(this.now.slice(0, 10) + ' · 成都时间')
            .fontSize(14)
            .fontColor(Ink.pale)
          if (this.attendance.loaded) {
            Text(this.attendance.open ? '在岗' : '未在岗')
              .fontSize(14)
              .fontWeight(FontWeight.Medium)
              .fontColor(Color.White)
              .padding({ left: 10, right: 10, top: 3, bottom: 3 })
              .backgroundColor(this.attendance.open ? Ink.good : '#33FFFFFF')
              .borderRadius(6)
          }
        }
        .width('100%')
        .justifyContent(FlexAlign.SpaceBetween)

        Text(this.now.slice(11, 19))
          .fontSize(44)
          .fontWeight(FontWeight.Bold)
          .fontColor(Color.White)
          .fontFeature('"tnum" on')
        Text(this.name + (this.attendance.open ? ` · 上班 ${moment(this.attendance.open.clockIn)} · ${this.attendance.open.inSite.name}` : ''))
          .fontSize(16)
          .fontColor(Color.White)
      }
      .width('100%')
      .padding(20)
      .alignItems(HorizontalAlign.Start)
      .backgroundColor(Ink.night)

      Column({ space: 12 }) {
        SitePicker({ attendance: this.attendance })
        BigButton({
          text: this.attendance.working ? '请稍候…' : this.attendance.open ? '下班打卡' : '上班打卡',
          ready: this.attendance.loaded && this.attendance.site !== null && !this.attendance.working && !this.attendance.uncertain &&
            !this.attendance.reading,
          icon: $r('app.media.ic_location'),
          press: () => { this.press(); }
        })
        if (this.attendance.note) {
          if (this.attendance.note.tone === Tone.PLAIN) {
            Hint({ text: this.attendance.note.text })
          } else {
            Notice({ text: this.attendance.note.text, good: this.attendance.note.tone === Tone.GOOD })
          }
        }
        QuietButton({
          text: this.attendance.uncertain ? '核对本次打卡' : '刷新状态',
          ready: !this.attendance.working && !this.attendance.reading,
          press: () => this.attendance.refresh()
        })
        Hint({ text: '只在打卡时读取一次位置。记录地点、距离和误差，不保存原始坐标。' })
      }
      .width('100%')
      .padding({ left: 16, right: 16, top: 4, bottom: 16 })
      .alignItems(HorizontalAlign.Start)
    }
  }
}

@ComponentV2
struct SitePicker {
  @Require @Param attendance: Attendance;

  private label(): string {
    if (this.attendance.site) {
      return this.attendance.site.name;
    }
    if (!this.attendance.loaded) {
      return '正在载入…';
    }
    return this.attendance.sites.length ? '请选择所在的门店或工地' : '暂无可用地点，请联系负责人设置';
  }

  @Builder
  choices() {
    Menu() {
      ForEach(this.attendance.sites, (site: Site) => {
        MenuItem({ content: site.name })
          .onClick(() => this.attendance.choose(site))
      }, (site: Site) => String(site.id))
    }
  }

  build() {
    Column({ space: 6 }) {
      Text('打卡地点')
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor(Ink.text)
      Row({ space: 12 }) {
        Text(this.label())
          .fontSize(16)
          .fontColor(Ink.text)
          .layoutWeight(1)
        if (this.attendance.sites.length > 1) {
          Text('更换')
            .fontSize(16)
            .fontColor(Ink.link)
        }
      }
      .width('100%')
      .constraintSize({ minHeight: 48 })
      .padding(12)
      .border({ width: 1, color: Ink.line, radius: 6 })
      .enabled(this.attendance.sites.length > 1 && !this.attendance.working && !this.attendance.uncertain)
      .bindMenu(this.choices())

      if (this.attendance.site) {
        Hint({ text: `须在中心 ${this.attendance.site.radius} 米内，定位误差不超过 ${accuracy(this.attendance.site)} 米。` })
      }
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }
}

@ComponentV2
struct MonthPanel {
  @Require @Param attendance: Attendance;

  private summary(): string {
    if (this.attendance.reading) {
      return '正在载入…';
    }
    return this.attendance.shifts.length ? `已结束班次合计 ${duration(this.attendance.seconds)}。按上班日归档。` : '这个月没有打卡记录。';
  }

  build() {
    Card() {
      Row() {
        Link({
          text: '上个月',
          ready: !this.attendance.reading,
          press: () => this.attendance.show(addMonths(this.attendance.month, -1))
        })
        Title({ text: `${this.attendance.month.slice(0, 4)} 年 ${Number(this.attendance.month.slice(5))} 月` })
        Link({
          text: '下个月',
          ready: !this.attendance.reading && this.attendance.month < this.attendance.thisMonth(),
          press: () => this.attendance.show(addMonths(this.attendance.month, 1))
        })
      }
      .width('100%')
      .justifyContent(FlexAlign.SpaceBetween)
      if (this.attendance.listProblem) {
        Notice({ text: '记录没有更新。' + this.attendance.listProblem })
      }
      Hint({ text: this.summary() })
    }
  }
}

@ComponentV2
struct ShiftPanel {
  @Require @Param shift: Shift;

  build() {
    Card() {
      Row() {
        Title({ text: this.shift.day })
        Text(this.shift.clockOut === null ? '进行中' : duration(this.shift.clockOut - this.shift.clockIn))
          .fontSize(16)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.shift.clockOut === null ? Ink.flame : Ink.good)
      }
      .width('100%')
      .justifyContent(FlexAlign.SpaceBetween)
      Divider().color(Ink.line)
      PunchRow({ label: '上班', at: this.shift.clockIn, stop: this.shift.inSite })
      if (this.shift.clockOut !== null && this.shift.outSite) {
        PunchRow({ label: '下班', at: this.shift.clockOut, stop: this.shift.outSite })
      }
    }
  }
}

@ComponentV2
struct PunchRow {
  @Param label: string = '';
  @Param at: number = 0;
  @Require @Param stop: Stop;

  build() {
    Row({ space: 12 }) {
      Text(this.label)
        .fontSize(16)
        .fontColor(Ink.soft)
      Column() {
        Text(moment(this.at))
          .fontSize(16)
          .fontColor(Ink.text)
        Hint({ text: `${this.stop.name} · 距中心 ${this.stop.distance} 米 · 误差约 ${this.stop.accuracy} 米` })
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)
    }
    .width('100%')
    .alignItems(VerticalAlign.Top)
  }
}
