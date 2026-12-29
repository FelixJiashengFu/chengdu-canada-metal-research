import { AppModel } from '../AppModel';
import { explain } from '../data/Api';
import { chengdu } from '../data/Attendance';
import { Files, SavedFile } from '../data/Files';
import { Card, Hint, Ink, Title } from './Theme';

function size(bytes: number): string {
  if (bytes < 1000) {
    return `${bytes} B`;
  }
  return bytes < 1_000_000 ? `${Math.round(bytes / 1000)} kB` : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

@ComponentV2
export struct FilesPage {
  private model: AppModel = AppModel.current;
  private files: Files | undefined = AppModel.current.session?.files;
  @Local list: SavedFile[] = [];

  aboutToAppear(): void {
    this.list = this.files?.list() ?? [];
  }

  private async attempt(work: (files: Files) => Promise<void>): Promise<void> {
    if (this.files) {
      try {
        await work(this.files);
      } catch (error) {
        this.model.tell(explain(error as Error));
      }
    }
  }

  private async remove(file: SavedFile): Promise<void> {
    if (await this.model.ask('删除这个文件？', `${file.name} 会从本机删除，无法恢复。业务系统里的记录不受影响。`, '删除')) {
      await this.attempt(async (files: Files) => files.remove(file));
      this.list = this.files?.list() ?? [];
    }
  }

  private async export(file: SavedFile): Promise<void> {
    this.attempt(async (files: Files) => {
      if (await files.export(file)) {
        this.model.tell('已另存到手机。');
      }
    });
  }

  @Builder
  actions(file: SavedFile) {
    Menu() {
      MenuItem({ content: '分享' })
        .onClick(() => { this.attempt((files: Files) => files.share(file)); })
      MenuItem({ content: '另存到手机' })
        .onClick(() => { this.export(file); })
      MenuItem({ content: '删除' })
        .contentFontColor(Ink.bad)
        .onClick(() => { this.remove(file); })
    }
  }

  build() {
    List({ space: 10 }) {
      ListItem() {
        Column({ space: 4 }) {
          Title({ text: '文件', large: 24 })
          Hint({ text: '业务页面导出的表格和下载的客户附件都在这里，只有当前账号能看到。来自客户的附件请核实后再打开。' })
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
      }
      if (this.list.length === 0) {
        ListItem() {
          Card() {
            Title({ text: '还没有文件' })
            Hint({ text: '在「业务」里导出表格或下载附件后，会自动出现在这里。' })
          }
        }
      }
      ForEach(this.list, (file: SavedFile) => {
        ListItem() {
          Card({ inset: { left: 16, right: 4, top: 10, bottom: 10 } }) {
            Row({ space: 12 }) {
              Row({ space: 12 }) {
                Image($r('app.media.ic_files_on'))
                  .width(22)
                  .height(22)
                Column() {
                  // The ending stays visible, because it tells what kind of file a customer sent.
                  Text(file.name)
                    .fontSize(16)
                    .fontColor(Ink.text)
                    .maxLines(1)
                    .textOverflow({ overflow: TextOverflow.Ellipsis })
                    .ellipsisMode(EllipsisMode.CENTER)
                  Hint({ text: chengdu(file.changed * 1000).slice(0, 16).replace('T', ' ') + ' · ' + size(file.size) })
                }
                .alignItems(HorizontalAlign.Start)
                .layoutWeight(1)
              }
              .layoutWeight(1)
              .constraintSize({ minHeight: 48 })
              .onClick(() => { this.attempt((files: Files) => files.open(file)); })
              // An IconButton would take the tap for itself, and the menu would stay shut.
              Button({ type: ButtonType.Normal }) {
                Image($r('app.media.ic_more'))
                  .width(22)
                  .height(22)
              }
              .width(48)
              .height(48)
              .backgroundColor(Color.Transparent)
              .accessibilityText(`${file.name} 的操作`)
              .bindMenu(this.actions(file))
            }
            .width('100%')
          }
        }
      }, (file: SavedFile) => file.name)
    }
    .width('100%')
    .height('100%')
    .padding({ left: 16, right: 16 })
    .contentStartOffset(16)
    .contentEndOffset(16)
    .scrollBar(BarState.Off)
  }
}
