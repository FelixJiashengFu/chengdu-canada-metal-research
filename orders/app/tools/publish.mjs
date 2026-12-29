// Prepares the files for staff who install from the company website:
//   node orders/app/tools/publish.mjs <signed direct apk> <empty folder> "这一版的更新说明"
// Upload both files to https://www.cdlishengmetal.com/app/. Installed apps read latest.json when someone taps 检查更新.
import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {basename,join} from 'node:path';

const [apk,folder,notes]=process.argv.slice(2);
if(!apk||!folder||!notes){throw new Error('需要三个参数：安装包、输出文件夹、更新说明');}
if(/unsigned|trial|dev/i.test(basename(apk))){throw new Error('这不是正式签名的安装包：'+basename(apk));}
const settings=Object.fromEntries((await readFile(new URL('../android/gradle.properties',import.meta.url),'utf8')).split('\n').filter(line=>line.startsWith('lisheng.')).map(line=>line.split(/=(.*)/s).slice(0,2)));
const bytes=await readFile(apk),name='lisheng-'+settings['lisheng.versionName']+'.apk';
await mkdir(folder,{recursive:true});
await copyFile(apk,join(folder,name));
await writeFile(join(folder,'latest.json'),JSON.stringify({
  versionCode:Number(settings['lisheng.versionCode']),versionName:settings['lisheng.versionName'],minSdk:26,
  url:new URL(name,settings['lisheng.updates']).href,sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length,notes
},null,2)+'\n');
console.log('已生成 '+name+' 和 latest.json，共 '+(bytes.length/1e6).toFixed(1)+' MB。');
