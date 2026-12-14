from pathlib import Path
import sys,subprocess,json
stage=Path(sys.argv[1])
root=stage/'Luma-Linux'
out=Path(sys.argv[2]).absolute()
def file(p,dst,mode='0644'):
    return {'src':str(p.resolve()),'dst':dst,'file_info':{'mode':int(mode,8)}}
cfg={'name':'luma-photos','arch':'amd64','platform':'linux','version':'1.0.1','section':'graphics','priority':'optional','maintainer':'Luma','description':'Local photo and video library\n Offline desktop album with a local timeline.','vendor':'Luma','license':'See bundled notices','contents':[file(Path('packaging/linux.desktop'),'/usr/share/applications/luma-photos.desktop'),file(Path('assets/icon.png'),'/usr/share/icons/hicolor/512x512/apps/luma-photos.png')]}
for p in sorted(root.rglob('*')):
    if not p.is_file():continue
    mode='04755' if p.name=='chrome-sandbox' else ('0755' if p.stat().st_mode&0o111 else '0644')
    cfg['contents'].append(file(p,'/opt/luma-photos/'+p.relative_to(root).as_posix(),mode))
cfg['overrides']={'deb':{'depends':['libc6 (>= 2.31)','libgtk-3-0 | libgtk-3-0t64','libnss3','libxss1','libx11-6','libasound2 | libasound2t64','libgbm1','libxkbcommon0','libxrandr2','libatk-bridge2.0-0 | libatk-bridge2.0-0t64','libdrm2','libxcomposite1','libxdamage1','libxfixes3','libatspi2.0-0 | libatspi2.0-0t64']},'rpm':{'depends':['gtk3','nss','libX11','libXcomposite','libXdamage','libXfixes','libXrandr','libxkbcommon','alsa-lib','mesa-libgbm','libdrm']}}
cfg['deb']={'compression':'gzip'}
cfg['rpm']={'compression':'gzip'}
config=stage/'linux.yaml'
config.write_text(json.dumps(cfg))
procs=[subprocess.Popen(['nfpm','package','-f',str(config),'-p',fmt,'-t',str(out/('LumaPhotos-1.0.1-Linux-x64.'+fmt))]) for fmt in ['deb','rpm']]
assert [p.wait() for p in procs]==[0,0]
