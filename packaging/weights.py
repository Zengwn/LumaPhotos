from pathlib import Path
import json,hashlib,base64
def build(src,dest):
 def artifact(file):
  obj=json.loads((src/file).read_bytes())
  group=(obj if type(obj)==list else obj["weightsManifest"])[0]
  data=b"".join((src/path).read_bytes() for path in group["paths"])
  size=sum(__import__('math').prod(w['shape'])*{'uint8':1,'uint16':2,'int32':4,'float32':4,'bool':1}[w.get('quantization',w)['dtype']] for w in group['weights'])
  assert size==len(data),(size,len(data))
  return [obj,base64.b64encode(data).decode('ascii')]
 pack=dict(face=artifact('ssd_mobilenetv1_model-weights_manifest.json'),objects=artifact('model.json'))
 dest.write_text("window.detectorData="+json.dumps(pack,separators=(',',':'))+";",encoding='utf8')
if __name__=='__main__':build(Path('enhanced'),Path('pro-models.js'))
