# Drone SmartScout illustration source. Copyright 2026 Marcin Zaranski.
# All rights reserved. This artwork is not covered by the MIT code license.
from draw_plates import *

def shutters():
    begin(720,360,'Before the shutters lift','A blue shopfront and its brass latch, with the old town street opening into first light.')
    dawn()
    path('M0 271H720V360H0Z','url(#stone)')
    row(277,.65,160,20)
    basilica(496,173,.61)
    facade(519,220,43,78,'#b89990',navy,7)
    for n,(x,w,h,body,roof) in enumerate([(633,100,150,'#aa7e72',ink),(578,57,112,'#ddb38e',plum),(542,37,96,'#cd9c82',rust),(515,29,71,'#e1ba91',violet)]):
        facade(x,279-h,w,h,body,roof,n)
    path('M0 292L388 248L459 269L720 360H0Z','#7b7784')
    path('M0 332L411 264L651 360H0Z','#f3c59a',o=.67)
    path('M0 358L411 268L563 360H0Z','#d4ad95',o=.59)
    path('M0 331L411 267L655 359','none','#fce0a7',1.8,o=.71)
    paving(268,360,411)
    for a,b,h,c in [(473,286,13,rose),(464,286,11,ink),(515,306,14,ink)]:
        small_person(a,b,h,c)
    # A row of buildings sweeps from the foreground to the same vanishing line.
    for i,(l,r,top,bot,body) in enumerate([(235,347,70,322,'#9b8391'),(345,386,138,296,'#ad8183'),(385,418,167,281,'#c89e8e'),(417,443,195,268,'#dfad91')][::-1]):
        poly([(l,top),(r,top+34),(r,bot-20),(l,bot)],body,ink,.68)
        path(f'M{l} {top}l{r-l} 34v-12l{-r+l} -53Z',plum)
        path(f'M{l} {top+6}l{r-l} 32M{l} {bot-18}l{r-l} -16','none','#ecc8a0',1.3)
        w=r-l
        for ri in range(2):
            for j in range(3):
                x=l+w*(j+.55)/3; y=top+35+(x-l)*.29+ri*(36 if w>69 else 23)
                window(round(x,1),round(y,1),max(3,w*.115),14 if w>69 else 9,navy,(i+j+ri)%5==0,True)
        for j in range(2):
            x=l+(j+.24)*w/2; sy=bot-21-(x-l)*.18
            path(f'M{x:.1f} {sy+20:.1f}v-37q{w*.17:.1f} -18 {w*.34:.1f} 0v31Z',navy)
        line(l,bot,r,bot-20,navy,1.9)
    # shopfront detail: fine slats delimit the latch edge, with worn city layers outside.
    path('M0 -10H186L252 16V313L0 361Z',night)
    path('M0 -5H188L250 16V311L225 322V29H0Z','#2e4c70')
    path('M3 73L213 81V291L3 333Z','#1a385c')
    path('M4 71L213 80V291L4 333Z','none','#8293a0',2)
    for i in range(22):
        y=76+i*11
        path(f'M5 {y}l210 {7-i*1.9:.2f}v4l-210 {-7+i*1.9:.2f}Z',rng.choice([navy,'#254a6e','#294f75','#365776']))
        line(6,y+4,209,y+11-i*1.9,'#7f8e98',.65,.63)
        for _ in range(5):
            x=rng.uniform(6,206); yy=y+x*(7-i*1.9)/210+rng.uniform(.4,2.4)
            line(round(x,1),round(yy,1),round(x+9,1),round(yy+.2,1),'#d0b095',.51,.39)
    path('M220 33H238V312L220 318Z','#456181')
    path('M231 40V314','none','#b99483',2.2,o=.88)
    path('M222 42V313','none','#152b4c',3)
    path('M0 67L220 74M0 62L221 69','none','#536d87',1.7)
    path('M116 191L184 187L191 190L189 202L120 210L115 206Z','#0a1a31',o=.6)
    path('M125 193L181 189L187 192L184 199L125 205Z','#b68449',ink,1)
    path('M126 194L182 190M127 197L181 193','none','#ffda91',.8)
    path('M142 186L150 185V210L142 211Z M170 185L177 184V205L170 206Z','#68717e',night,.85)
    ellipse(146,198,2,2,bronze); ellipse(173,195,2,2,bronze)
    path('M142 187V208M170 186V204','none','#d2a467',.6)
    path('M252 78q10 -8 19 2l6 9','none',ink,2.6)
    path('M266 89h20l-5 5h-13ZM270 93h10l4 15h-17Z',ink)
    path('M271 94h8l2 11h-11Z','#ffd790')
    path('M266 108h19l-5 5h-8Z',bronze)
    ellipse(276,99,13,13,'#edb681',.12)
    finish(720,360,'Shutters')

def arch():
    begin(720,360,'A square through an arch','The unequal spires of St Mary’s stand in the light beyond a brick and limestone arch.')
    dawn()
    path('M0 249H720V360H0Z','url(#stone)')
    path('M0 275H720V360H0Z','#e7ba91',o=.78)
    path('M0 278H720V302L319 285L0 314Z','#ba8f84')
    row(277,.84,-55,25)
    basilica(385,110,1.06)
    facade(464,221,43,55,'#c69880',plum,1)
    facade(511,193,52,84,'#dbaf8a',navy,2)
    paving(275,360,395,.41)
    path('M150 360L429 279L587 280L370 360Z','#e9c398',o=.68)
    for a,b,h,c in [(292,307,18,ink),(306,307,16,rose),(542,293,12,navy),(482,281,9,plum),(331,285,8,carmine)]:
        small_person(a,b,h,c)
    outer='M0 0H720V360H614V201C614 75 512 6 420 6C284 6 173 116 173 232V360H0Z'
    path(outer,navy)
    inner='M0 0H720V360H651V203C651 72 535 -6 424 -6C267 -6 122 104 122 252V360H0Z'
    path(inner,night)
    for i in range(58):
        q=math.pi*(i/58)
        a=423+266*math.cos(q); b=215-218*math.sin(q)
        c=423+246*math.cos(q); d=215-202*math.sin(q)
        line(round(a,2),round(b,2),round(c,2),round(d,2),plum,1.5,.75)
    for rr in (300,319,350):
        for i in range(30):
            q=(i+1)*math.pi/31
            a=423+rr*math.cos(q); b=214-(rr-55)*math.sin(q)
            line(round(a,1),round(b,1),round(a+12,1),round(b-4,1),'#52627b',.7,.32)
    path('M173 360V232C173 116 284 6 420 6C512 6 614 75 614 201V360','none','#dfa27f',2.6)
    path('M166 360V232C166 116 278 7 411 4M620 343V202C620 164 602 124 584 103','none','#697b94',2)
    for x in (93,132,147,625,639,668,708):
        line(x,205 if x>600 else 236,x,360,'#485a75',1,.67)
    for y in range(236,351,22):
        line(0,y+11,166,y,'#485a72',.9,.68)
        line(619,y,720,y+5,'#4e6078',.8,.73)
    path('M0 341L122 345L173 335L173 360H0ZM614 342L651 351L720 345V360H614Z','#101d32')
    finish(720,360,'Arch')

def roofs():
    state = rng.getstate()
    rng.seed(64)
    dawn()
    path('M0 249H720V360H0Z','url(#stone)')
    row(247,.71,-17,25,['#cfaa8a','#c9a192','#d3ac8d','#be8b81','#a58485'])
    basilica(426,106,1.05)
    for i,(x,w,h,c) in enumerate([(0,67,86,'#c59b80'),(69,55,89,'#ba8b83'),(126,65,112,'#bb9391'),(191,52,76,'#b2938d'),(242,43,78,'#d7ad8a'),(286,62,107,'#dfa880'),(348,48,91,'#b5887b'),(504,58,79,'#d0a589'),(565,62,104,'#ba8e86'),(627,61,83,'#d5a78c'),(687,37,101,'#c58b77')]):
        facade(x,249-h,w,h,c,[blue,rust,navy,plum][i%4],i)
    path('M0 249H720V258L0 257Z','#dda889')
    path('M0 284L720 257V321H0Z','#9a8b92',o=.8)
    paving(258,321,388,.48)
    for x,y,h,c in [(338,268,11,ink),(347,268,10,rose),(571,266,10,ink)]:
        small_person(x,y,h,c)
    rng.setstate(state)

def reflection():
    begin(720,655,'A second skyline','An upright old town roofline with a dark cobbled foreground and matching inverted spires in a puddle.')
    roofs()
    rect(0,321,720,334,'#32465d')
    for j in range(14):
        yy=312+j*26
        for i in range(17):
            xx=-33+i*49+(j%2)*23+rng.randint(-2,3)
            poly([(xx+3,yy+2),(xx+45,yy),(xx+49,yy+19),(xx+44,yy+24),(xx,yy+22),(xx-1,yy+7)],rng.choice(['#425874','#475b74','#3c516a','#56637a','#506078']),ink,.82)
            path(f'M{xx+4} {yy+2}l40 -2l4 4','none','#a99599',.67,o=.59)
    pool='M91 376Q126 348 197 353Q229 324 308 342Q370 329 420 345Q469 344 504 354Q566 344 623 378L683 423Q703 454 665 487Q656 508 620 514L591 544Q532 586 491 572Q429 594 371 582L294 595Q238 594 221 571Q165 581 131 546Q72 529 85 488Q22 454 70 419Z'
    path(pool,'#101e38','#b09592',4)
    clip('pool',pool); clipped('pool')
    rect(0,321,720,334,'#dfad90')
    g('translate(0 614) scale(1 -1)')
    roofs()
    end()
    rect(0,321,720,334,'#213e60',.2)
    for i in range(105):
        x=rng.uniform(61,681); y=rng.uniform(357,585)
        line(round(x,1),round(y,1),round(x+rng.uniform(4,39),1),round(y-rng.uniform(-1,1),1),rng.choice(['#ffd1a0','#1b3d64','#bf9e9c']),rng.uniform(.5,1.8),rng.uniform(.17,.61))
    end()
    path('M91 376Q126 348 197 353Q229 324 308 342Q370 329 420 345Q469 344 504 354Q566 344 623 378L683 423M665 487Q656 508 620 514L591 544Q532 586 491 572','none','#dfae91',1.2,o=.8)
    finish(720,655,'Skyline')

def glass():
    begin(720,360,'A second skyline, on a dry morning','The same rooftop silhouettes recast as a shop window reflection.')
    rect(0,0,720,360,'#303a53')
    g('translate(720 0) scale(-1 1)')
    roofs()
    end()
    rect(0,0,720,360,'#415b7a',.44)
    path('M65 0H143L56 360H0ZM351 0H393L310 360H268ZM680 0H705L613 360H584Z','#fcdec1',o=.18)
    for x,w in [(-14,43),(105,30),(564,29),(694,48)]:
        path(f'M{x} 0h{w}v360h{-w}Z',night)
        line(x+w-4,0,x+w-4,360,'#b49482',2)
        line(x+3,0,x+3,360,'#6f7a8a',1)
        for y in range(5,355,12):
            line(x+4,y,x+w-8,y+5,'#617385',.49,.46)
    path('M0 304H720V329H0Z',night)
    path('M0 310H720M0 314H720','none','#ccab93',1)
    path('M455 278H470V307H455Z','#b17c54',navy,1)
    finish(720,360,'Glass')

def xy(x,y,z=0): return (365+x*.94-y*.93,359+x*.46+y*.48-z)
def tile(x,y,w,d,h=0,fill=navy,stroke='none',weight=1):
    poly([xy(x,y,h),xy(x+w,y,h),xy(x+w,y+d,h),xy(x,y+d,h)],fill,stroke,weight)
def footprint(x,y,w,d,h,wall,shade,roof,variant=0):
    a=xy(x,y,h); b=xy(x+w,y,h); c=xy(x+w,y+d,h); e=xy(x,y+d,h)
    poly([xy(x,y),xy(x+w,y),xy(x+w+12,y+d+21),xy(x-2,y+d+21)],plum,o=.16)
    poly([e,c,xy(x+w,y+d),xy(x,y+d)],wall,'#885e57',.4)
    poly([b,c,xy(x+w,y+d),xy(x+w,y)],shade,'#765d62',.4)
    ridge=[xy(x,y+d/2,h+min(w,d)*.34),xy(x+w,y+d/2,h+min(w,d)*.34)]
    poly([a,b,ridge[1],ridge[0]],blue if roof==navy else roof,plum,.37)
    poly([ridge[0],ridge[1],c,e],roof,plum,.4)
    poly([b,c,ridge[1]],shade,plum,.38)
    line(*ridge[0],*ridge[1],'#d2a591',.65,.6)
    for off in range(4,int(w-3),6):
        A=xy(x+off,y+d*.96,h+1); B=xy(x+off,y+d*.54,h+min(w,d)*.31)
        line(*A,*B,'#fde0af',.37,.35)
    for side in range(2):
        length=d if side else w
        for off in range(4,int(length-4),9 if length>35 else 7):
            for vert in range(4,int(h)-4,8):
                P=lambda dd,zz: xy(x+w,y+dd,zz) if side else xy(x+dd,y+d,zz)
                poly([P(off,vert),P(off+3.4,vert),P(off+3.4,vert+4),P(off,vert+4)], ink)
                line(*P(off-.6,vert),*P(off+4,vert),sand,.47)
    if variant%3 == 0:
        X,Y=xy(x+w*.33,y+d*.38,h+min(w,d)*.23)
        path(f'M{X:.2f} {Y:.2f}v-8l3 -2 4 2v9l-3 2Z',rust,plum,.5)

def atlas():
    begin(720,720,'Rynek Główny, imagined from above','Illustrated, not-to-scale market square and old town roofscape: Cloth Hall, Town Hall Tower, and the unequal basilica spires.')
    rect(0,0,720,720,'#e1c49b')
    tile(-850,-850,1700,1700,0,'#e5cda9')
    tile(-149,-153,298,305,0,'#ecd7b1','#c4a280',1.5)
    tile(-136,-145,271,289,0,'#efddb7','#fff2ce',2)
    for i in range(15):
        line(*xy(-143,-151+i*21),*xy(141,-151+i*21),'#b8947e',.5,.49)
        line(*xy(-143+i*20,-151),*xy(-143+i*20,144),'#b8947e',.5,.49)
    tile(-69,-122,85,216,0,'#e3c9a5','#c6a188',.7)
    for i in range(550):
        xx=rng.uniform(-540,540); yy=rng.uniform(-540,540)
        X,Y=xy(xx,yy)
        if 2<X<718 and 2<Y<718: ellipse(X,Y,rng.uniform(.45,1.9),rng.uniform(.31,.67),rng.choice([ochre,'#fff2ce','#c5a17e']),.48)
    buildings=[]
    for blockx in [-479,-372,-264,-150,-39,76,184,291,395]:
        for blocky in [-477,-365,-258,-152,-42,67,177,283,390]:
            if blockx in [-150,-39,76] and blocky in [-152,-42,67]: continue
            if blockx==184 and blocky==-152: continue # leave the basilica apron
            X,Y=xy(blockx+44,blocky+42)
            if not(-125<X<845 and -80<Y<805): continue
            tile(blockx,blocky,94,95,0,'#be9c88','#d8af95',1.3)
            tile(blockx+20,blocky+24,57,42,0,'#9ca68b' if (blockx+blocky)%4 else '#b6a48b')
            for side in range(2):
                off=0
                while off < 88:
                    w=min(rng.randint(17,30),93-off)
                    ox=blockx+off; oy=blocky+side*72
                    if w>5:
                        buildings.append((ox,oy,w,rng.randrange(16,25),rng.randrange(18,43),rng.choice([sand,limestone,'#d8ae98','#debca3','#c4907e']),rng.choice(['#9b756e','#b7937a','#b9857a']),rng.choice([navy,blue,plum,'#465d79',rust,rose]),len(buildings)))
                    off+=w+rng.uniform(.55,2.2)
            for side in range(2):
                for i in range(2):
                    ox=blockx+side*73; oy=blocky+27+i*21
                    buildings.append((ox,oy,rng.randrange(15,21),18,rng.randrange(20,40),rng.choice([sand,'#d8ae98','#d6ae90']),ochre,rng.choice([navy,plum,rose,blue]),len(buildings)))
    for i in range(40):
        x,y=rng.uniform(-138,136),rng.uniform(-142,144)
        X,Y=xy(x,y)
        small_person(X,Y,rng.uniform(3.2,5.3),rng.choice([ink,navy,plum,carmine]))
    for b in sorted(buildings,key=lambda b: b[0]+b[1]+b[2]+b[3]): footprint(*b)
    # Clock, Cloth Hall and basilica have individual silhouettes, not repeated blocks.
    footprint(-118,-24,27,28,58,limestone,rose,ink,1)
    X,Y=xy(-109,-9,59)
    g(f'translate({X} {Y}) scale(.61)')
    path('M-16 20V-4H16V15L8 22Z','#a45f57',navy,.85)
    path('M-13 0q1 -16 7 -20l-1 -11l7 -6l7 6l-1 11q6 4 7 20Z',ink)
    path('M-1 -44V-26m-3 -14h6','none',bronze,.9)
    ellipse(-4,7,5,5,'#f2cd88'); line(-4,7,-2,4,ink,1)
    end()
    footprint(-48,-107,43,177,22,limestone,rose,plum,1)
    for y in range(-102,68,10):
        a,b=xy(-5,y,18),xy(-5,y+7,18)
        c,d=xy(-5,y+7,0),xy(-5,y,0)
        t=xy(-5,y+3.5,23)
        poly([d,a,t,b,c],navy)
        w,e=xy(-5,y,24),xy(-5,y+8,24)
        line(*w,*e,'#ffe7ba',1.6)
        for j in range(2):
            A=xy(-5,y+j*4,25); B=xy(-5,y+j*4,29+j%2)
            line(*A,*B,sand,1.2)
    for y in [-98,-62,-24,17,55]:
        X,Y=xy(-39,y,34); path(f'M{X:.1f} {Y:.1f}v-6l3 -1v6z',rust,navy,.45)
    footprint(133,-99,49,61,28,rose,rust,navy,2)
    X,Y=xy(146,-76,73)
    g(f'translate({X} {Y}) rotate(-8) scale(.71)')
    path('M-27 79V8H-4v24h13v-8h22v69L7 105Z',rust,ink,.8)
    path('M-19 82V9H-4v24h13v-8h14v63L7 101Z','#c27c6d')
    for x,y in [(-21,15),(-14,15),(13,29),(19,29),(-20,33),(-13,33),(12,47),(19,47)]:
        window(x,y,3.8,11,ink,False,True)
    crown(-15,8,.69,True); crown(20,25,.66,False)
    end()
    for x,y,d in [(-126,-111,10),(-126,-96,8),(113,113,9),(126,124,11),(-175,84,11),(126,-133,7),(106,-141,8)]:
        X,Y=xy(x,y)
        path(f'M{X:.1f} {Y:.1f}l15 11h-9l-10 -9Z',plum,o=.24)
        line(X,Y,X,Y-d,'#826550',1)
        ellipse(X,Y-d,d*.65,d*.48,green)
        ellipse(X-2,Y-d-2,d*.4,d*.37,'#a9ae88')
    finish(720,720,'Square')

def tower():
    begin(720,360,'The clock holds its breath','Town Hall Tower silhouette and round clock from the illustrated square, with open paving to its right.')
    dawn()
    row(269,.88,-19,24)
    basilica(552,148,.81)
    path('M0 270H720V360H0Z','url(#stone)')
    path('M0 273H720V291L313 300L0 316Z','#e3b58c')
    paving(270,360,410,.53)
    path('M172 322l57 -24 243 62H274Z','#34435e',o=.45)
    # Hall arcade opposite the tall square tower.
    path('M299 234l26 -24h188l41 19v43H297Z',limestone,ink,1.2)
    path('M296 211l39 -29 166 -1 46 27 -97 4Z',plum,ink,.78)
    path('M304 232v-22h220v20Z','#ddb58c',rust,.85)
    for i in range(12):
        x=306+i*20
        path(f'M{x} 210v-8h8v8m2 60v-20q-6 -12 -13 0v19',ink)
        line(x,215,x+12,215,'#f8dab3',.9)
    for x,y,h,c in [(277,292,11,rose),(271,292,10,navy),(428,282,10,carmine),(557,282,9,navy),(572,289,12,plum)]:
        small_person(x,y,h,c)
    path('M164 316V127H220V298L189 320Z',rust,ink,1.24)
    path('M165 125H202V313l-13 7l-24 -6Z','#bd816b')
    path('M202 125H221V298L201 309Z','#e1aa7f')
    path('M158 128q2 -17 14 -33q5 -7 5 -19h-2l1 -15l12 -7l13 8l1 14h-3q1 14 9 23q12 12 16 28Z',navy,ink,1.2)
    path('M188 55l13 8l1 14h-3q1 14 9 23q12 12 16 28h-28q7 -14 2 -23q-10 -17 -10 -50Z',blue)
    path('M181 54V45l7 -11l8 11v9Z',ink)
    ellipse(188,34,2,2,bronze)
    line(188,24,188,33,bronze,1.05)
    for y in [135,200,242,273]:
        path(f'M162 {y}h59v3h-58Z','#e4b889')
        line(204,y+3,219,y+3,rose,1)
    for y in [151,206,230,256]:
        if y!=151:
            window(182,y,9,19,ink,False,True)
        window(207,y,6,13,rust,False,True)
    ellipse(186,159,16,17,'#915c4c'); ellipse(186,159,13.3,14.4,navy); ellipse(186,159,11.9,12.9,'#efd29a')
    for i in range(12):
        q=math.pi*i/6
        line(round(186+math.sin(q)*9.1,2),round(159+math.cos(q)*9.7,2),round(186+math.sin(q)*10.8,2),round(159+math.cos(q)*11.5,2),ink,.83)
    path('M185 159l6 -6m-5 6l-5 3','none',ink,1.2)
    ellipse(186,159,1.2,1.2,ink)
    path('M178 315v-14q9 -16 20 -1v15Z',navy)
    finish(720,360,'Tower')

shutters()
arch()
reflection()
glass()
atlas()
tower()
