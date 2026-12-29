import { common, wantConstant } from '@kit.AbilityKit';
import { uniformTypeDescriptor } from '@kit.ArkData';
import { util } from '@kit.ArkTS';
import { fileIo, fileUri, picker } from '@kit.CoreFileKit';
import { share } from 'entry/Share';
import { Advice } from './Api';
import { Person } from './Store';

export interface SavedFile {
  name: string;
  path: string;
  /** Seconds. */
  changed: number;
  size: number;
}

/** Exports and attachments saved from the business pages. Each account sees only its own. */
export class Files {
  private context: common.UIAbilityContext;
  private folder: string;

  constructor(context: common.UIAbilityContext, person: Person) {
    this.context = context;
    this.folder = `${context.filesDir}/documents/${person.id}`;
  }

  list(): SavedFile[] {
    if (!fileIo.accessSync(this.folder)) {
      return [];
    }
    const files = fileIo.listFileSync(this.folder).map((name: string): SavedFile => {
      const path = `${this.folder}/${name}`;
      const facts = fileIo.statSync(path);
      return { name: name, path: path, changed: facts.mtime, size: facts.size };
    });
    return files.sort((left: SavedFile, right: SavedFile) => right.changed - left.changed);
  }

  /** `data` is Base64, as the web page sends it. Returns the name the file was given. */
  async save(name: string, data: string): Promise<string> {
    const bytes = await new util.Base64Helper().decode(data);
    if (!fileIo.accessSync(this.folder)) {
      fileIo.mkdirSync(this.folder, true);
    }
    const clean = Files.cleanName(name);
    const dot = clean.lastIndexOf('.');
    const stem = dot > 0 ? clean.slice(0, dot) : clean;
    const ending = dot > 0 ? clean.slice(dot) : '';
    let free = clean;
    for (let copy = 1; fileIo.accessSync(`${this.folder}/${free}`); copy++) {
      free = `${stem} (${copy})${ending}`;
    }
    const partial = `${this.context.cacheDir}/saving-${util.generateRandomUUID()}`;
    try {
      const file = fileIo.openSync(partial, fileIo.OpenMode.CREATE | fileIo.OpenMode.WRITE_ONLY);
      try {
        // A full disk may take only a part without reporting an error.
        if (fileIo.writeSync(file.fd, bytes.buffer as ArrayBuffer) !== bytes.length) {
          throw new Error('short write');
        }
      } finally {
        fileIo.closeSync(file);
      }
      fileIo.moveFileSync(partial, `${this.folder}/${free}`);
    } finally {
      // Half a file may hold customer data, and nobody could see or delete it.
      if (fileIo.accessSync(partial)) {
        fileIo.unlinkSync(partial);
      }
    }
    return free;
  }

  remove(file: SavedFile): void {
    fileIo.unlinkSync(file.path);
  }

  private type(file: SavedFile): string {
    const dot = file.name.lastIndexOf('.');
    return dot < 0 ? 'general.file' : uniformTypeDescriptor.getUniformDataTypeByFilenameExtension(file.name.slice(dot).toLowerCase());
  }

  async open(file: SavedFile): Promise<void> {
    try {
      await this.context.startAbility({
        action: 'ohos.want.action.viewData',
        uri: fileUri.getUriFromPath(file.path),
        type: this.type(file),
        flags: wantConstant.Flags.FLAG_AUTH_READ_URI_PERMISSION
      });
    } catch (_) {
      throw new Advice('手机里没有能打开这种文件的应用，可以先分享到电脑或 WPS。');
    }
  }

  async share(file: SavedFile): Promise<void> {
    try {
      await share(this.context, fileUri.getUriFromPath(file.path), this.type(file), file.name);
    } catch (_) {
      throw new Advice('没有可以分享的应用。');
    }
  }

  /** Copies the file to a place the person chooses. False when no place was chosen. */
  async export(file: SavedFile): Promise<boolean> {
    const places = await new picker.DocumentViewPicker(this.context).save({ newFileNames: [file.name] });
    if (!places.length) {
      return false;
    }
    try {
      const target = fileIo.openSync(places[0], fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
      try {
        await fileIo.copyFile(file.path, target.fd);
      } finally {
        fileIo.closeSync(target);
      }
    } catch (_) {
      throw new Advice('没有保存成功，请换一个位置再试。');
    }
    return true;
  }

  /**
   * File names come from a web page and must stay inside the folder. A name may have at most 255 bytes,
   * and a Chinese character takes three.
   */
  static cleanName(name: string): string {
    return name.replace(/[\\/:*?"<>|\u0000-\u001f\u007f-\u009f]/g, '_').trim().replace(/^\.+/, '').slice(-80) || '文件';
  }
}
