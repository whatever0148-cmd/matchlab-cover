"""Rebuild the standalone browser demo without any server routes."""
from pathlib import Path
import base64

root=Path(__file__).resolve().parent
html=(root/'index.html').read_text().replace('Demo · RM','Sandbox · RM').replace('Demo checkout','Sandbox checkout')
for name in ['styles.css','sponsor.css']:
    html=html.replace(f'<link rel="stylesheet" href="{name}">','<style>\n'+(root/name).read_text()+'\n</style>')
for name in ['sponsor.js','app.js']:
    code=(root/name).read_text()
    if name=='app.js':
        code=code.replace("file=location.protocol==='file:'","file=true")
        start=code.index(' const res=await fetch(')
        end=code.index('\n}',start)
        code=code[:start]+code[end:]
    html=html.replace(f'<script src="{name}"></script>','<script>\n'+code+'\n</script>')
image=base64.b64encode((root/'dog.jpg').read_bytes()).decode()
html=html.replace('src="dog.jpg"','src="data:image/jpeg;base64,'+image+'"')
assert '/api/' not in html and 'fetch(' not in html
(root/'docs').mkdir(exist_ok=True)
(root/'docs'/'index.html').write_text(html)
