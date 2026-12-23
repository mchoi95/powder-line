"""What each trail and lift is called and how hard it is, read off the resorts' own published maps
(Furano 2023-24, Niseko United 2026-27) and matched to OpenStreetMap ways. `ok` = the match has a second source."""
F_NAMES = {  # official code: level, OSM name, ok
 'A1':('mid','Spies',1),'A2':('mid','Sailer',0),'A3':('hard','Challenge',0),'A4':('hard','Kumagera',0),'B1':('easy','Spies',1),'B2':('easy','Ropeway',1),
 'C1':('easy','Prince',1),'C2':('mid','Todomatsu',0),'D1':('easy','Sailer',1),'D2':('easy','Shirakaba',1),'D3':('mid','Romance',0),'E1':('hard','Panorama',0),'E2':('mid','Technical',0),
 'F1':('easy','Rinkan',1),'F2':('mid','Training B',1),'F3':('mid',None,0),'F4':('easy','Azeria',1),'F5':('easy','Junior G',1),'F6':('easy','Family G',1),'F7':('easy','Lesson',1),
 'G1':('easy','Wide G',1),'G2':('mid','Dynamic',1),'G3':('mid','Giant',1),'H1':('mid','Link Run',0),'K1':('mid','Ladies Downhill',0),'K2':('hard','Furikozawa',0),'K3':('hard','Ladies Downhill',0),'K4':('hard','Ura Kokabe',0),
 'Premium Zone':('hard','Premium Zone',1)}
F_WAYS = {'F3':['667041756','667041761'],'K3':['667069894'],'A1':['507273142','667047170'],'B1':['667047169','667342805','507273146'],'A2':['507273144'],'D1':['667342800'],'K1':['507322337','667069892','667069895'],
 'G1':['667344195','507322348']}  # Kokabe has no code of its own: it runs straight into G1
F_UNGROOMED = {'E1','A3','K2','K3','K4','F3','Premium Zone'}
F_LIFTS = [  # code, name, kind, seats, OSM way, base
 ('A','Furano Ropeway','tram',101,'475431614','Furano'),('B','Downhill Swift No.1','chair',4,'507273152','Furano'),('C','Prince Romance','chair',2,'507273151','Furano'),
 ('D','Downhill Romance No.2','chair',2,'507273148',None),('E','Downhill Romance No.3','chair',2,'475431615',None),('F','Kitanomine Swift No.1','chair',4,'303769182','Kitanomine'),
 ('G','Kitanomine Romance No.2','chair',2,'475619375',None),('H','Link Lift','chair',2,'475418179',None),('K','Kitanomine Gondola','gondola',6,'475418178','Kitanomine')]
E,M,H='easy','mid','hard'
N_NAMES={'Hirafu':dict(Large=H,Dynamic=H,Shirakaba=E,Center=M,Rinkan=M,Jumbo=M,**{'Beginners access':E},Super=H,Furiko=M,Kokutai=M,**{'Ni-kabe':H},Green=E,Konayuki=H,Miharashi=H,Holiday=E,Boyo=E,Kogen=E,**{'King area access pass':E},Onsenzawa=H,Alpen=M,Sennoki=E,Family=E),
'Hanazono':{'Youtei Sunset':M,'Renraku':E,'Parallel':M,'Mango Salad':E,'Crystal Garden':M,'Legend of Shinya':H,"Colly's Folly":M,'Juicy Fruit':E,'Stairway to Heaven':M,'Stomping Ground':M,'Silver Dream':M,'Setsuzoku':M},
'Village':{'Wonderland':M,'Ukairo':M,'Snorkel':H,'Dabesa':E,'Joppin':H,'Zangi':H,'Nekko no Kabe':M,'Junkyard':M,'Konbu':H,'Superstition':H,'Jagaimo':H,'Enchantment':E,'Namara':M,'Make Sense':E,'Misoshiru':H,'Unforgettable':E,'Cruiser':E,'Pure Magic':E,'Koguma':M,'Banzai':E,"Don't Blink":M,'Next Stage':E,'Shaky Knees':E,'Yard Sale':H,'Final Fling':E,'Ageimo':E,'Boomerang':E,'Hinode Ski Run':E,'Ritz Ski Run':E},
'Annupuri':{'Champion':H,'Panorama':M,'Utopia':M,'Silver':M,'S-ji':M,'Shirakaba':M,'Paradise':E,'Family':E,'Merchen':H,'Junior':E,'Challenge':H,'Dynamic':M,'Fukayuki-rinkan':H}}
N_FIX={"Don't Bliink":"Don't Blink",'"S" ji':'S-ji','King Area Access Pass':'King area access pass','Hanazono Park':'Stomping Ground'}
# lit at night on the official map (yellow)
N_LIT={('Annupuri','Paradise'),('Annupuri','Family'),('Annupuri','Junior'),('Annupuri','Dynamic'),('Village','Banzai'),('Village','Next Stage'),('Village','Ageimo'),('Village','Shaky Knees'),('Village','Final Fling'),
 ('Hirafu','Super'),('Hirafu','Beginners access'),('Hirafu','Furiko'),('Hirafu','Kokutai'),('Hirafu','Green'),('Hirafu','Ni-kabe'),('Hirafu','Kogen'),('Hirafu','Boyo'),('Hirafu','Alpen'),('Hirafu','Sennoki'),('Hirafu','Family'),('Hanazono',"Colly's Folly"),('Hanazono','Juicy Fruit')}
N_LIFTS=[('Annupuri Gondola','gondola',6,'457906860','Annupuri',1),('Jumbo Hooded Quad #1','chair',4,'159119369','Annupuri',1),('Jumbo Pair #2','chair',2,'457906871','Annupuri',0),('Jumbo Pair #3','chair',2,'457906859','Annupuri',0),('Jumbo Pair #4','chair',2,'194602314','Annupuri',0),('Dream Quad #1','chair',4,'690316044','Annupuri',1),
('Niseko Gondola','gondola',6,'22650208','Village',1),('Shin Mori-no Gondola','gondola',8,'194602316','Village',1),('Country Road Chair','chair',2,'194602310','Village',0),('Wonderland Chair A','chair',1,'22650078','Village',0),('Wonderland Chair B','chair',1,'457906857','Village',0),('Banzai Chair','chair',2,'506403453','Village',1),('Community Chair','chair',2,'194602319','Village',1),('Upper Village Gondola','gondola',8,'967692897','Village',1),('Village Express','gondola',8,'967692896','Village',1),
('Ace Family Quad #1','chair',4,'22650015','Hirafu',1),('Ace Gondola','gondola',10,'22650058','Hirafu',1),('Ace Quad #3','chair',4,'22650071','Hirafu',0),('Ace Pair #4','chair',2,'22650074','Hirafu',0),('King Gondola','gondola',8,'194602318','Hirafu',1),('King Holiday Pair','chair',2,'22650040','Hirafu',1),('King Sixpack #3','chair',6,'22650153','Hirafu',0),('King Single #4','chair',1,'22650086','Hirafu',0),('Swinging Monkey','chair',2,'22650190','Hirafu',0),
('Hanazono Hooded #1','chair',6,'22650115','Hanazono',1),('Hanazono Quad #2','chair',4,'22650110','Hanazono',0),('Hanazono Hooded Quad #3','chair',4,'22650107','Hanazono',0),('Hanazono Symphony Gondola','gondola',10,'1109178099','Hanazono',1)]
N_UNSURE_LIFTS={'Shin Mori-no Gondola':'New for 2026-27; drawn on the line of the old Mori-no Chair','Ace Quad #3':'New for 2026-27; drawn on the line of the old pair chair','Wonderland Chair A':'On the official map, but marked abandoned in the open data'}
N_LEAVE_OUT={'1108854579'}  # an unnamed line from the summit, outside the official map
# One line redrawn: near the bottom of the Link Lift OpenStreetMap takes F2 straight across a gully (13 m down and up again).
# GSI aerial photo and survey show the trail following the road round it, so that stretch is traced from the photo.
# way -> {vertex to replace: new points}. PLACEHOLDER – VERIFY
BENDS = {
    '507322344': {1: [[142.338396, 43.339421], [142.338567, 43.339515], [142.338814, 43.339568], [142.339128, 43.339584], [142.339465, 43.339603], [142.339757, 43.339636], [142.340049, 43.339679], [142.340327, 43.339710], [142.34061, 43.339793], [142.34088, 43.339809], [142.341127, 43.33979]]},
    '667041763': {1: [[142.340327, 43.339710], None]},  # the link that crosses it: same place, one shared point more
}
# Unnamed joins that OpenStreetMap lacks. The resort map shows Superstition and Zangi starting at the top of the Country Road Chair;
# the mapped lines begin 160 m away on the knoll beside it. Line across the open ground: PLACEHOLDER – VERIFY
JOINS = {'niseko': [([[140.666106, 42.862788], [140.66635, 42.86263], [140.66680, 42.86243], [140.66725, 42.86227], [140.667604, 42.862122]], 'hard')]}
