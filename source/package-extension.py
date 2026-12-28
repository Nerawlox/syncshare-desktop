import zipfile,pathlib,json
p=pathlib.Path('extension')
with zipfile.ZipFile('../SyncShare-Desktop.xpi','w',zipfile.ZIP_DEFLATED) as z:
 for f in p.rglob('*'):
  if f.is_file(): z.write(f,f.relative_to(p).as_posix())
with zipfile.ZipFile('../SyncShare-Desktop.xpi') as z:
 assert z.testzip() is None
 m=json.loads(z.read('manifest.json'))
 for f in m['background']['scripts']+sum([s['js'] for s in m['content_scripts']],[]):assert f in z.namelist()
 assert 'nativeMessaging' in m['permissions']
 print('PASS XPI')
