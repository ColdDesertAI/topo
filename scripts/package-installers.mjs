// Builds the Nino Topo Mac DMG and Windows ZIP from the current V3 release HTML (the same file as /italie/ live).
// Requires macOS (clang, codesign, hdiutil). Builds the V3 release itself first (TOPO_V3_RELEASE=1), so it never
// packages an older output file. Install location and file name stay those of NINO 2.0.x (…/TOPO/NINO/NINO.html),
// so saved progress (same browser origin) carries over when an older install is replaced.
// Usage: node scripts/package-installers.mjs 3.0.1 301
// Output: output/installers/Nino-Topo-<version>-macOS.dmg, Nino-Topo-<version>-Windows.zip, SHA256SUMS.txt.
// Signing: ad hoc only. Normal distribution outside this machine still needs a Developer ID signature and notarization.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chmodSync,copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const [version,build]=process.argv.slice(2);
if(!/^\d+\.\d+\.\d+$/.test(version||'')||!/^\d+$/.test(build||''))throw Error('Usage: node scripts/package-installers.mjs <version> <build>');
const root=resolve(import.meta.dirname,'..'),out=join(root,'output/installers'),html=join(root,'output/html/TOPO-V3-Italie.html');
const run=(cmd,args,opts={})=>execFileSync(cmd,args,{stdio:['ignore','pipe','pipe'],...opts}).toString();
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
execFileSync(process.execPath,[join(root,'scripts/build-v3-preview.mjs')],{cwd:root,stdio:'inherit',env:{...process.env,TOPO_V3_RELEASE:'1'}});
const body=readFileSync(html,'utf8');
if(body.includes('TOPO_V3_PREVIEW')||body.includes('niets wordt bewaard'))throw Error('V3 file is the demo, not the release');
const htmlSha=sha(html);
mkdirSync(out,{recursive:true});
const work=mkdtempSync(join(tmpdir(),'nino-installers-')),label=`Nino Topo ${version}`,base=`Nino-Topo-${version}`;
try{
 // macOS: NINO.app with a Mach-O launcher (a script executable makes LaunchServices fail with -10669).
 const app=join(work,'dmg/Nino Topo.app'),contents=join(app,'Contents');
 for(const d of ['MacOS','Resources'])mkdirSync(join(contents,d),{recursive:true});
 run('clang',['-arch','arm64','-arch','x86_64','-mmacosx-version-min=11.0','-O2','-Wall','-Werror','-o',join(contents,'MacOS/NINO'),join(root,'installers/macos/launcher.c')]);
 copyFileSync(join(root,'installers/macos/launch.sh'),join(contents,'Resources/launch.sh'));chmodSync(join(contents,'Resources/launch.sh'),0o755);
 copyFileSync(join(root,'installers/macos/NinoTopo.icns'),join(contents,'Resources/NinoTopo.icns'));
 copyFileSync(html,join(contents,'Resources/NINO.html'));
 const plist={CFBundleDevelopmentRegion:'nl',CFBundleExecutable:'NINO',CFBundleIconFile:'NinoTopo',CFBundleIdentifier:'nl.topo.nino.offline',CFBundleInfoDictionaryVersion:'6.0',CFBundleName:'Nino Topo',CFBundleDisplayName:'Nino Topo',CFBundlePackageType:'APPL',CFBundleShortVersionString:version,CFBundleVersion:build,LSMinimumSystemVersion:'11.0',LSUIElement:true};
 writeFileSync(join(contents,'Info.plist'),'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n'+Object.entries(plist).map(([k,v])=>`\t<key>${k}</key>\n\t`+(v===true?'<true/>':`<string>${v}</string>`)).join('\n')+'\n</dict>\n</plist>\n');
 run('plutil',['-lint',join(contents,'Info.plist')]);
 run('codesign',['--force','--sign','-','--timestamp=none',app]);
 run('codesign',['--verify','--deep','--strict',app]);
 symlinkSync('/Applications',join(work,'dmg/Programma’s'));
 const dmg=join(out,`${base}-macOS.dmg`);rmSync(dmg,{force:true});
 run('hdiutil',['create','-quiet','-volname',label,'-srcfolder',join(work,'dmg'),'-fs','HFS+','-format','UDZO','-imagekey','zlib-level=9',dmg]);
 run('hdiutil',['verify','-quiet',dmg]);

 // Windows: the same HTML, the installer script pinned to this HTML's hash.
 const name=`${base}-Windows`,folder=join(work,'win',name);mkdirSync(folder,{recursive:true});
 const cmd=readFileSync(join(root,'installers/windows/Installeer Nino Topo.cmd.template'),'utf8').replaceAll('{{HTML_SHA256}}',htmlSha).replaceAll('{{VERSION}}',version);
 if(/\{\{/.test(cmd))throw Error('Unfilled installer template');
 writeFileSync(join(folder,'Installeer Nino Topo.cmd'),cmd);
 copyFileSync(join(root,'installers/windows/Lees mij.txt'),join(folder,'Lees mij.txt'));copyFileSync(join(root,'installers/windows/NinoTopo.ico'),join(folder,'NINO.ico'));
 copyFileSync(html,join(folder,'NINO.html'));
 const zip=join(out,`${name}.zip`);rmSync(zip,{force:true});
 run('zip',['-X','-q','-r',zip,name],{cwd:join(work,'win')});

 const sums=[[html,'TOPO-V3-Italie.html'],[dmg,`${base}-macOS.dmg`],[zip,`${name}.zip`]].map(([f,n])=>`${sha(f)}  ${n}`).join('\n')+'\n';
 writeFileSync(join(out,'SHA256SUMS.txt'),sums);process.stdout.write(sums);
}finally{rmSync(work,{recursive:true,force:true});}
