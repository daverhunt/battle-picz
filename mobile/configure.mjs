import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const edit=(path,pattern,value)=>{
 const src=readFileSync(path,'utf8');
 if(!src.match(pattern))throw Error('Unexpected iOS template: '+path);
 writeFileSync(path,src.replace(pattern,value));
};
const project='ios/App/App.xcodeproj/project.pbxproj';
const build=process.env.PROJECT_BUILD_NUMBER || '1';
if(!/^\d+$/.test(build))throw Error('Invalid build number');
edit(project,/TARGETED_DEVICE_FAMILY = "1,2";/g,'TARGETED_DEVICE_FAMILY = 1;');
edit(project,/CURRENT_PROJECT_VERSION = 1;/g,'CURRENT_PROJECT_VERSION = '+build+';');
edit('ios/App/App/Info.plist',/\s*<string>UIInterfaceOrientationLandscape(?:Left|Right)<\/string>/g,'');
edit('ios/App/App/Base.lproj/LaunchScreen.storyboard',/scaleAspectFill/,'scaleAspectFit');
if(process.platform==='darwin'){
 execFileSync('swift',['artwork.swift'],{stdio:'inherit'});
}else console.log('Native artwork generation requires macOS');
