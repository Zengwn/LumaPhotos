import plistlib,sys
from pathlib import Path
base=Path(sys.argv[1])
for arch in ['mac','mac-arm64']:
    contents=base/arch/'Luma Photos.app/Contents'
    for p in [contents/'Info.plist',*contents.glob('Frameworks/Luma Helper*.app/Contents/Info.plist')]:
        info=plistlib.loads(p.read_bytes())
        info['CFBundleVersion']=info['CFBundleShortVersionString']='1.0.1'
        if p.parent==contents:
            info.update(CFBundleDisplayName='Luma Photos',CFBundleName='Luma Photos',CFBundleDevelopmentRegion='en')
            info['ElectronAsarIntegrity']['Resources/app.asar']['hash']=(base/'hash').read_text().strip()
        p.write_bytes(plistlib.dumps(info))
    for lang,title in [('en','Luma Photos'),('zh_CN','光屿相册'),('zh_TW','光嶼相冊'),('zh-Hans','光屿相册'),('zh-Hant','光嶼相冊')]:
        p=contents/'Resources'/(lang+'.lproj')/'InfoPlist.strings'
        p.parent.mkdir(exist_ok=True)
        p.write_text(f'"CFBundleDisplayName" = "{title}";\n"CFBundleName" = "{title}";\n',encoding='utf-16')
    (contents/'Resources/QuickStart.txt').write_bytes(Path('QuickStart.txt').read_bytes())
