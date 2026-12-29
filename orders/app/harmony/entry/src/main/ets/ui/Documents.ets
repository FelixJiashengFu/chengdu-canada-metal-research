import { AppModel, LegalText } from '../AppModel';
import { rawText } from '../data/RawText';
import { IconButton, Ink, Title } from './Theme';

@ComponentV2
export struct DocumentPage {
  @Require @Param document: LegalText;
  private model: AppModel = AppModel.current;
  private lines: string[] = [];

  aboutToAppear(): void {
    this.lines = rawText(this.model.context, this.document.file).split('\n').filter((line: string) => line.trim() !== '');
  }

  build() {
    Column() {
      Row() {
        IconButton({ icon: $r('app.media.ic_back'), words: '返回', press: () => { this.model.back(); } })
        Title({ text: this.document.title })
      }
      .width('100%')

      List({ space: 10 }) {
        ForEach(this.lines, (line: string) => {
          ListItem() {
            if (line.startsWith('## ')) {
              Title({ text: line.slice(3) })
            } else if (line.startsWith('# ')) {
              Title({ text: line.slice(2), large: 22 })
            } else {
              Text(line.startsWith('- ') ? '·  ' + line.slice(2) : line)
                .fontSize(16)
                .lineHeight(24)
                .fontColor(Ink.text)
            }
          }
          .width('100%')
          .align(Alignment.Start)
        })
      }
      .layoutWeight(1)
      .padding({ left: 20, right: 20 })
      .contentStartOffset(8)
      .contentEndOffset(32)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Ink.tint)
  }
}
