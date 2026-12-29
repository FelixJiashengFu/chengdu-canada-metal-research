// Prepares the files for staff who install from the company website:
//   node orders/app/tools/publish.mjs <signed direct apk> <empty folder> "这一版的更新说明"
// Upload both files to https://www.cdlishengmetal.com/app/. Installed apps read latest.json when someone taps 检查更新.
import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import {basename,dirname,join} from 'node:path';

const [apk,folder,notes]=process.argv.slice(2);
if(!apk||!folder||!notes){throw new Error('需要三个参数：安装包、输出文件夹、更新说明');}
// The build writes this file next to the package. It names the edition and the version that are really inside.
const built=JSON.parse(await readFile(join(dirname(apk),'output-metadata.json'),'utf8')),[inside]=built.elements;
if(built.variantName!=='directRelease'||inside.outputFile!==basename(apk)||/unsigned/.test(inside.outputFile)){throw new Error('请使用 assembleDirectRelease 生成的、已签名的安装包');}
const settings=Object.fromEntries((await readFile(new URL('../android/gradle.properties',import.meta.url),'utf8')).split('\n').filter(line=>line.startsWith('lisheng.')).map(line=>line.split(/=(.*)/s).slice(0,2)));
const bytes=await readFile(apk),name='lisheng-'+inside.versionName+'.apk';
await mkdir(folder,{recursive:true});
await copyFile(apk,join(folder,name));
await writeFile(join(folder,'latest.json'),JSON.stringify({
  versionCode:inside.versionCode,versionName:inside.versionName,minSdk:26,
  url:new URL(name,settings['lisheng.updates']).href,sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length,notes
},null,2)+'\n');
console.log('已生成 '+name+' 和 latest.json，共 '+(bytes.length/1e6).toFixed(1)+' MB。');
