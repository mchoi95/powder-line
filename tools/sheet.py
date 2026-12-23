# contact sheet: python3 tools/sheet.py out.jpg a.png b.png ...
import sys
from PIL import Image
ims=[Image.open(p).convert('RGB') for p in sys.argv[2:]]
w,h=ims[0].size;c=2 if len(ims)>1 else 1;r=(len(ims)+c-1)//c
o=Image.new('RGB',(w*c,h*r))
for i,m in enumerate(ims):o.paste(m.resize((w,h)),(w*(i%c),h*(i//c)))
o.save(sys.argv[1],quality=92)
