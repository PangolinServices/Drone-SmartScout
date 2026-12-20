# Drone SmartScout illustration source. Copyright 2026 Marcin Zaranski.
# All rights reserved. This artwork is not covered by the MIT code license.
"""Original SmartScout plate masters, v2. Pure vector, with no imported images."""
from pathlib import Path
import math
import os
import random

TO = Path(os.environ.get('SMARTSCOUT_ART_MASTERS', 'unpublished-art-masters'))
TO.mkdir(exist_ok=True, parents=True)
ink='#14274a'; night='#101d34'; navy='#1b3455'; blue='#345c7d'
sky='#f6d2a4'; blush='#de9c84'; rose='#bb715e'; carmine='#843e3f'
sand='#f4ddac'; limestone='#e9c18e'; ochre='#b58462'; violet='#687b8d'
plum='#4f5168'; green='#718779'; bronze='#8d653c'; rust='#8f554b'
p=[]; rng=random.Random(310)

def out(s): p.append(s)
def path(d,f='none',s='none',w=1,o=1):
    out(f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}" opacity="{o}"/>')
def rect(x,y,w,h,f,o=1,r=0):
    out(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" opacity="{o}"/>')
def ellipse(x,y,rx,ry,f,o=1):
    out(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}" opacity="{o}"/>')
def poly(pts,f,s='none',w=1,o=1):
    out('<polygon points="'+ ' '.join(f'{x:.2f},{y:.2f}' for x,y in pts)+f'" fill="{f}" stroke="{s}" stroke-width="{w}" opacity="{o}"/>')
def line(x,y,a,b,s,w=1,o=1):
    path(f'M{x:.2f} {y:.2f}L{a:.2f} {b:.2f}','none',s,w,o)
def g(t): out(f'<g transform="{t}">')
def end(): out('</g>')
def clip(k,d):
    out(f'<defs><clipPath id="{k}"><path d="{d}"/></clipPath></defs>')
def clipped(k): out(f'<g clip-path="url(#{k})">')
def begin(w,h,name,desc):
    p.clear()
    out(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><title>{name}</title><desc>{desc}</desc>')
    out('<defs><linearGradient id="dawn" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#66788e"/><stop offset=".46" stop-color="#dbab96"/><stop offset="1" stop-color="#ffdeaa"/></linearGradient><linearGradient id="stone" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#caaba1"/><stop offset="1" stop-color="#52647a"/></linearGradient><pattern id="paper" width="32" height="32" patternUnits="userSpaceOnUse">')
    r=random.Random(4)
    for _ in range(250):
        x,y,a=r.random()*32,r.random()*32,r.uniform(.15,.55)
        ellipse(f'{x:.2f}',f'{y:.2f}',f'{a:.2f}',f'{a*.68:.2f}',r.choice(['#fff9e2','#252c44']),r.choice([.12,.19,.23]))
    out('</pattern></defs>')
def finish(w,h,name):
    rect(0,0,w,h,'url(#paper)',.74)
    out('</svg>')
    (TO/f'{name}.svg').write_text('\n'.join(p)+'\n')

def window(x,y,w,h,body,bright=False,arched=False):
    if arched: path(f'M{x} {y+h}V{y+w/2:.2f}q{w/2:.2f} {-w*.7:.2f} {w} 0v{h-w/2:.2f}Z',body)
    else: rect(x,y,w,h,body)
    if bright: rect(x+1.1,y+1.2,w-2.2,h-2.4,'#e3ac72')
    line(x+.35,y+h+.6,x+w+.7,y+h+.6,'#eed0a4',.75)
    if w >= 6:
        line(x+w/2,y+2,x+w/2,y+h-.2,'#947b72' if not bright else '#423e53',.68)
        line(x+.6,y+h*.54,x+w-.6,y+h*.54,'#947b72' if not bright else '#423e53',.62)

def facade(x,y,w,h,wall,roof,kind,n=2):
    rect(x,y,w,h,wall)
    path(f'M{x:.1f} {y+h}v{-h}h{w*.12:.2f}v{h}Z',ink,o=.18)
    if kind%4==0:
        poly([(x-2,y),(x+w*.5,y-w*.62),(x+w+2,y)],roof)
        poly([(x+3,y-1),(x+w*.5,y-w*.59),(x+w*.31,y-1)],blue)
        if w>30: window(x+w*.46,y-w*.33,w*.09,w*.16,ink,False,True)
    elif kind%4==1:
        poly([(x-2,y),(x+w*.18,y-w*.3),(x+w*.23,y-w*.5),(x+w*.72,y-w*.49),(x+w*.94,y-w*.28),(x+w+2,y)],roof)
        path(f'M{x+w*.17:.2f} {y-w*.30:.2f}H{x+w*.94:.2f}','none','#ca9b8a',1)
        if w>25:
            for t in (.31,.64):
                poly([(x+w*t-3,y-w*.18),(x+w*t,y-w*.29),(x+w*t+4,y-w*.18)],limestone)
                rect(x+w*t-2,y-w*.18,5,w*.11,ink)
    elif kind%4==2:
        path(f'M{x-1:.1f} {y}v{-w*.36:.2f}h{w*.18:.2f}v{-w*.17:.2f}h{w*.2:.2f}v{-w*.12:.2f}h{w*.25:.2f}v{w*.12:.2f}h{w*.2:.2f}v{w*.17:.2f}h{w*.19:.2f}V{y}Z',wall,plum,.68)
        if w>24: rect(x+w*.47,y-w*.39,w*.09,w*.13,plum)
    else:
        poly([(x-2,y),(x+w*.13,y-w*.42),(x+w*.82,y-w*.42),(x+w+2,y)],roof)
        if w>28: path(f'M{x+w*.19} {y-w*.31}h{w*.56}m{-w*.61} {w*.1}h{w*.65}','none',night,.85,o=.42)
    if w>22:
        rx=x+w*(.23 if kind%2 else .67)
        rect(rx,y-w*.5,3.8,w*.2,rust)
        rect(rx-1,y-w*.51,5.7,1.3,ink)
    line(x-1,y,x+w+1,y,'#ffe0ae',1.8)
    for row in range(n):
        yy=y+(row+.55)*h/(n+1)
        for j in range(2 if w<38 else 3):
            xx=x+(j+1)*w/(3 if w<38 else 4)-w*.055
            window(xx,yy,max(3,w*.11),max(6,h*.11),navy,(j+row+kind)%7==0,kind%3==0)
        line(x+3,yy+h*.18,x+w-2,yy+h*.18,'#845849',.85,o=.4)
    base=h*.25
    rect(x,y+h-base,w,base,'#ad8476' if kind%3==0 else '#b28d78',.72)
    for j in range(2 if w>=35 else 1):
        sw=w*(.28 if w>=35 else .4); sx=x+w*(.13 if w>=35 else .3)+j*w*.46
        path(f'M{sx:.2f} {y+h}V{y+h-base*.63:.2f}q{sw/2:.2f} {-base*.52:.2f} {sw:.2f} 0V{y+h}Z',navy)
        line(sx+sw*.83,y+h-base*.68,sx+sw*.83,y+h-1,'#e3b58a',.6)
    line(x,y+h,x+w,y+h,plum,.9)

def crown(x,y,scale=1,long=True):
    g(f'translate({x} {y}) scale({scale})')
    poly([(-13,6),(-16,0),(-13,-3),(-7,-8),(-4,-21),(0,-51 if long else -32),(4,-18),(8,-8),(14,-3),(16,0),(13,6)],night)
    poly([(0,-49 if long else -30),(4,-18),(8,-7),(13,-1),(10,4),(1,4)],blue)
    if long:
        for xx,dd in [(-12,10),(-7,16),(7,15),(12,9)]:
            poly([(xx-2,2),(xx,-dd),(xx+2,2)],navy)
            line(xx,-dd-2,xx,-dd+1,'#e6bb77',.6)
    else:
        path('M-16 0q1 -9 9 -10q8 -21 19 1q7 2 7 11Z',navy)
        path('M3 -21q3 10 10 13l4 9H8Z',blue)
    ellipse(0,-52 if long else -32,1.7,1.7,'#c8a467')
    line(0,-59 if long else -40,0,-53 if long else -34,'#c8a467',.8)
    end()

def basilica(x,y,k=1):
    g(f'translate({x} {y}) scale({k})')
    path('M-37 137V98l14 -24 7 3v-14L13 34l29 29v15l12 -4 21 24v39Z',rust,ink,1)
    poly([(-23,81),(13,43),(48,81),(48,90),(-23,87)],'#425474')
    for xx,yy in ((-18,0),(25,33)):
        path(f'M{xx-15} 139V{yy}h30v{139-yy}Z','#aa6260',ink,1.2)
        rect(xx+4,yy,11,139-yy,'#d08b74')
        for level in (yy+10,yy+44,yy+72):
            if level>=112: continue
            for xx2 in (xx-8,xx+2): window(xx2,level,5,14,ink,False,True)
            line(xx-15,level+19,xx+15,level+19,'#e0a37c',1)
        crown(xx,yy,1,yy==0)
    path('M-8 140v-17q6 -13 14 0v17Z',ink)
    end()

def dawn(w=720,h=360):
    rect(0,0,w,h,'url(#dawn)')
    path('M0 105Q173 65 377 119T720 113v8Q524 137 345 125T0 114Z','#f4bd97',o=.57)
    path('M40 143q120 -14 187 4l142 22Q192 147 40 158ZM435 136q130 -13 285 -8v5q-201 9 -285 8Z','#ffe4b9',o=.61)
    for i in range(19):
        x=rng.randint(10,710); y=rng.randint(34,179)
        line(x,y,x+rng.randint(3,43),y+rng.choice([0,1]),'#ffe5c2',rng.uniform(.25,.65),.37)

def small_person(x,y,h,coat=navy,shadow=True):
    if shadow: ellipse(x+4,y+1,h*.38,h*.08,plum,.53)
    line(x-1.6,y-2,x-2.7,y,coat,.9)
    line(x+1.2,y-2,x+2.3,y,coat,.9)
    path(f'M{x-2.2} {y-2}l.4 {-h*.55:.2f}q1.5 -1 3.2 0l1.2 {h*.55:.2f}Z',coat)
    ellipse(x,y-h*.78,1.4,1.55,coat)
    line(x-1.5,y-h*.61,x+1,y-h*.59,'#efbb90',.7)

def paving(y0,end_y,apex,shade=.65):
    for n in range(20):
        x=n*45-90
        line(apex+(x-apex)*.16,y0,x,end_y,'#514f65',.7,shade)
    d=end_y-y0
    for v in (.04,.09,.16,.25,.38,.55,.77,1):
        y=y0+d*v
        line(0,y,720,y,'#544f63',.6,.46)
    for i in range(160):
        x=rng.random()*720; y=y0+rng.random()*d
        line(x,y,x+rng.uniform(1,8),y-rng.uniform(0,2),rng.choice(['#ffe9b7','#2d4359']),.62,.26)

def row(y,scale,start=-10,count=20,choices=None):
    x=start
    colors=choices or [limestone,'#d0a899','#c5ad91','#d8b8a3','#d5aa82','#a69396']
    for i in range(count):
        w=rng.randint(25,62)*scale
        h=rng.randint(44,91)*scale
        facade(x,y-h,w,h,rng.choice(colors),rng.choice([navy,plum,rust,rose,blue]),i)
        x+=w-.1
