# The bathroom, at real size in metres. Blender -b -P tub.py -- --cam wide|tall --level 0..1 --out x.png [--crop] [--scale 1] [--samples 64]
import bpy,sys,math,argparse,os,json
from mathutils import Vector
A=argparse.ArgumentParser();A.add_argument('--cam',default='wide');A.add_argument('--levels',default='0.5');A.add_argument('--out',default='/tmp/tub');A.add_argument('--crop',action='store_true');A.add_argument('--scale',type=float,default=1);A.add_argument('--samples',type=int,default=48)
a=A.parse_args(sys.argv[sys.argv.index('--')+1:])
R=os.environ.get('TUB3D','/Users/anikesh/doeverything/.tools/tub3d');L=R.replace('tub3d','lane3d')
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def link(o): S.collection.objects.link(o);return o
def smooth(o):
    for p in o.data.polygons:p.use_smooth=True
    return o
def mat(name,col=(1,1,1),rough=.4,metal=0,coat=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.06
    return m
def texmat(name,folder,size,tint=None,rough=None,bump=1,sat=1,val=1):
    m=mat(name);t=m.node_tree;n=t.nodes;b=n['Principled BSDF'];c=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/size,)*3
    t.links.new(c.outputs['UV'],mp.inputs[0])
    def im(f,cs):
        i=n.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'{folder}/{f}.jpg');i.image.colorspace_settings.name=cs;t.links.new(mp.outputs[0],i.inputs[0]);return i
    d=im('col','sRGB');h=n.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=sat;h.inputs['Value'].default_value=val;t.links.new(d.outputs[0],h.inputs['Color']);o=h.outputs[0]
    if tint:
        x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;t.links.new(o,x.inputs[6]);x.inputs[7].default_value=(*tint,1);o=x.outputs[2]
    t.links.new(o,b.inputs['Base Color'])
    if rough is None:t.links.new(im('rough','Non-Color').outputs[0],b.inputs['Roughness'])
    else:b.inputs['Roughness'].default_value=rough
    nm=n.new('ShaderNodeNormalMap');nm.inputs[0].default_value=bump;t.links.new(im('nor','Non-Color').outputs[0],nm.inputs[1]);t.links.new(nm.outputs[0],b.inputs['Normal']);return m
def plane(name,o,u,v,m):  # uv in metres
    o,u,v=map(Vector,(o,u,v));me=bpy.data.meshes.new(name);me.from_pydata([o,o+u,o+u+v,o+v],[],[(0,1,2,3)]);uv=me.uv_layers.new()
    for i,c in enumerate([(0,0),(u.length,0),(u.length,v.length),(0,v.length)]):uv.data[i].uv=c
    me.materials.append(m);return link(bpy.data.objects.new(name,me))
def box(name,c,d,m,bev=.004):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c);o=bpy.context.object;o.scale=d;bpy.ops.object.transform_apply(location=False,rotation=False);b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;o.data.materials.append(m);return smooth(o)
def tube(name,pts,r,m,res=10):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=6;cu.use_fill_caps=True;s=cu.splines.new('NURBS');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_endpoint_u=True;s.order_u=3;s.resolution_u=res;cu.materials.append(m);return link(bpy.data.objects.new(name,cu))
def ball(c,r,m,sc=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=20,radius=r,location=c);o=bpy.context.object;o.scale=sc;o.data.materials.append(m);return smooth(o)
def cyl(c,r,h,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h,location=c,rotation=rot);o=bpy.context.object;b=o.modifiers.new('b','BEVEL');b.width=min(r,h)*.15;b.segments=3;o.data.materials.append(m);return smooth(o)
def model(k,loc,rz=0,s=1,rot=None,root=R):
    b=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{root}/mod/{k}/{k}.gltf');new=[o for o in bpy.data.objects if o not in b];e=link(bpy.data.objects.new(k,None))
    for o in new:
        if not o.parent:o.parent=e
    e.location=loc;e.rotation_euler=rot or (0,0,rz);e.scale=(s,)*3;return e

# ---- the tub: superellipse rings, outer skin up, rolled rim, inner skin down
H,F=.62,.10                                     # rim height, height of the underside
def ring(z,hl,hw,dx,n=2.5,N=160):
    o=[]
    for i in range(N):
        t=2*math.pi*i/N;c,s=math.cos(t),math.sin(t);o.append((dx+hl*abs(c)**(2/n)*(1 if c>=0 else -1),hw*abs(s)**(2/n)*(1 if s>=0 else -1),z))
    return o
def inner(k):   # k 0 floor .. 1 rim : half length, half width, shift
    e=min(1,k/.22);r=math.sqrt(max(0,1-(1-e)**2))
    return .44+.17*r+.15*k,.17+.085*r+.055*k,-.035*k
Z0=F+.045
def iz(k):return Z0+(H-Z0)*k
rings=[]
for i in range(1,17):k=i/16;q=inner(k);rings.append(ring(F+(H-.012-F)*k-.0,q[0]+.022,q[1]+.022,q[2]))
q=inner(1)
for i in range(9):t=math.pi*(-.25+1.25*i/8);rings.append(ring(H+.022*math.sin(t),q[0]+.03+.03*math.cos(t),q[1]+.03+.03*math.cos(t),q[2]))
for i in range(28,-1,-1):k=(i/28)**1.3;q=inner(k);rings.append(ring(iz(k),q[0],q[1],q[2]))
q=inner(0)
for f in (.7,.4,.12):rings.append(ring(Z0-.004*(1-f),q[0]*f,q[1]*f,0))
N=160;v=[p for r in rings for p in r];f=[(i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j) for i in range(len(rings)-1) for j in range(N)];f.append(tuple(range((len(rings)-1)*N,len(rings)*N)));f.append(tuple(reversed(range(N))))
def area(hl,hw,n=2.5):return 4*hl*hw*math.gamma(1+1/n)**2/math.gamma(1+2/n)
vol=[0]
for i in range(1,401):q=inner((i-.5)/400);vol.append(vol[-1]+area(q[0],q[1])*(H-Z0)/400*1000)
FULL=.90                                       # "full" is a little under the rim
CAP=vol[int(400*FULL)]
def z_of(level):
    t=level*CAP
    for i in range(1,401):
        if vol[i]>=t:return iz((i-1+(t-vol[i-1])/(vol[i]-vol[i-1]))/400)
print('LITRES',round(CAP,1))
en=mat('enamel',(.86,.86,.83),.12,0,.6);gr=mat('paint',(.018,.085,.07),.32,0,.35)
me=bpy.data.meshes.new('tub');me.from_pydata(v,[],f);me.materials.append(gr);me.materials.append(en);tub=link(bpy.data.objects.new('tub',me))
for p in me.polygons:p.material_index=0 if p.index<15*N or p.index==len(f)-1 else 1
me.update();smooth(tub)
# enamel under the surface goes blue-green with depth and carries moving light
t=en.node_tree;n=t.nodes;bs=n['Principled BSDF'];g=n.new('ShaderNodeNewGeometry');sx=n.new('ShaderNodeSeparateXYZ');t.links.new(g.outputs['Position'],sx.inputs[0])
dep=n.new('ShaderNodeMath');dep.operation='SUBTRACT';t.links.new(sx.outputs[2],dep.inputs[1])
mr=n.new('ShaderNodeMapRange');mr.inputs[1].default_value=0;mr.inputs[2].default_value=.33;mr.inputs[3].default_value=0;mr.inputs[4].default_value=1;t.links.new(dep.outputs[0],mr.inputs[0])
rp=n.new('ShaderNodeValToRGB');t.links.new(mr.outputs[0],rp.inputs[0]);e=rp.color_ramp.elements;e[0].color=(.86,.86,.83,1);e[1].color=(.20,.56,.57,1);x=e.new(.02);x.color=(.78,.86,.83,1);x=e.new(.45);x.color=(.42,.73,.72,1)
nz=n.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=5;nz.inputs['Detail'].default_value=1;vo=n.new('ShaderNodeTexVoronoi');vo.feature='SMOOTH_F1';vo.inputs['Scale'].default_value=11;ad=n.new('ShaderNodeVectorMath');ad.operation='ADD';sc=n.new('ShaderNodeVectorMath');sc.operation='SCALE';sc.inputs[3].default_value=.25
t.links.new(g.outputs['Position'],nz.inputs[0]);t.links.new(nz.outputs[1],sc.inputs[0]);t.links.new(g.outputs['Position'],ad.inputs[0]);t.links.new(sc.outputs[0],ad.inputs[1]);t.links.new(ad.outputs[0],vo.inputs[0])
ca=n.new('ShaderNodeMapRange');ca.interpolation_type='SMOOTHSTEP';ca.inputs[1].default_value=.38;ca.inputs[2].default_value=.72;ca.inputs[3].default_value=0;ca.inputs[4].default_value=.55;t.links.new(vo.outputs['Distance'],ca.inputs[0])
wet=n.new('ShaderNodeMapRange');wet.inputs[1].default_value=.0;wet.inputs[2].default_value=.05;t.links.new(dep.outputs[0],wet.inputs[0]);mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY';t.links.new(ca.outputs[0],mu.inputs[0]);t.links.new(wet.outputs[0],mu.inputs[1])
mx=n.new('ShaderNodeMix');mx.data_type='RGBA';t.links.new(mu.outputs[0],mx.inputs[0]);t.links.new(rp.outputs[0],mx.inputs[6]);mx.inputs[7].default_value=(.97,1,.97,1);t.links.new(mx.outputs[2],bs.inputs['Base Color'])
brass=mat('brass',(.72,.47,.17),.24,1);dark=mat('dark',(.02,.02,.02),.5)
for sx_ in (-1,1):
    for sy in (-1,1):
        X,Y=.47*sx_-.01,.20*sy
        ball((X,Y,.035),.035,brass);tube('leg',[(X,Y,.04),(X+.045*sx_,Y+.035*sy,.07),(X+.05*sx_,Y+.04*sy,.13),(X-.0*sx_,Y+.01*sy,.20)],.02,brass);ball((X+.035*sx_,Y+.03*sy,.125),.034,brass,(1,1,1.3))
cyl((.30,0,Z0+.001),.028,.006,brass);cyl((.30,0,Z0+.004),.016,.004,dark)
# tap, standing at the back, with its tag
TX,TY=.16,.40
for d in (-.075,.075):
    tube('riser',[(TX+d,TY,0),(TX+d,TY,.4),(TX+d,TY,.80)],.012,brass);cyl((TX+d,TY,.005),.032,.012,brass);ball((TX+d,TY,.80),.026,brass)
    cyl((TX+d,TY,.845),.012,.07,brass)
    for r in (0,math.pi/2):cyl((TX+d,TY,.882),.0065,.085,brass,(math.pi/2,0,r+.4));
    for r in range(4):t_=r*math.pi/2+.4;ball((TX+d+math.sin(t_)*.043,TY-math.cos(t_)*.043,.882),.0105,brass)
    cyl((TX+d,TY,.893),.013,.014,mat('porc',(.9,.9,.88),.1,0,1))
tube('bar',[(TX-.075,TY,.80),(TX,TY,.80),(TX+.075,TY,.80)],.017,brass);tube('spout',[(TX,TY,.80),(TX,TY,.93),(TX,TY-.03,.985),(TX,TY-.11,.985),(TX,TY-.155,.95),(TX,TY-.155,.87)],.0145,brass);cyl((TX,TY-.155,.868),.019,.022,brass)
card=mat('card',(.80,.69,.49),.85);red=mat('ink',(.35,.02,.015),.7)
tag=link(bpy.data.objects.new('tag',None));b_=box('card',(0,0,-.10),(.25,.0016,.145),card,.0007);b_.parent=tag
for i,(tx,sz) in enumerate((('OUT OF',.052),('ORDER',.060))):
    c=bpy.data.curves.new('tx','FONT');c.body=tx;c.size=sz;c.align_x='CENTER';c.extrude=.0003;c.font=bpy.data.fonts.load(f'{R}/tag.ttf');c.materials.append(red);o=link(bpy.data.objects.new('tx',c));o.rotation_euler=(math.pi/2,0,0);o.location=(0,-.0013,-.088-.057*i);o.parent=tag
tag.location=(TX-.0,TY-.178,.90);tag.rotation_euler=(-.10,.07,-.12 if a.cam=='wide' else -.45)
tube('string',[(TX-.06,TY-.172,.868),(TX-.03,TY-.172,.90),(TX,TY-.155,.925),(TX+.03,TY-.172,.90),(TX+.06,TY-.176,.868)],.0014,mat('string',(.55,.45,.3),.9))
# room
W=1.02
plane('floor',(-4,-4,0),(8,0,0),(0,8,0),texmat('floor',f'{R}/tex/floor_tiles_06',1.3,rough=None,val=1.25,sat=.7))
wall=texmat('tiles',f'{R}/tex/long_white_tiles',1.0,rough=.16,val=1.1,sat=.55);plane('tiles',(-4,W,0),(8,0,0),(0,0,1.18),wall)
pl=texmat('plaster',f'{L}/tex/painted_plaster_wall',1.9,tint=(.95,.60,.47),sat=.25,val=1.25);plane('plaster',(-4,W+.012,1.15),(8,0,0),(0,0,3),pl)
box('rail',(0,W-.006,1.195),(8,.045,.045),mat('railw',(.80,.79,.74),.35,0,.3),.012);box('skirt',(0,W-.01,.06),(8,.03,.12),mat('skirt',(.80,.79,.74),.35,0,.3),.008)
# things
model('painted_wooden_stool',(-1.13,.42,0),.3);S.view_layers[0].update()
def top(nm):
    bb=[o for o in bpy.data.objects if o.parent and o.type=='MESH' and nm in o.name.lower()]
    return max((o.matrix_world@Vector(c)).z for o in bb for c in o.bound_box)
st=top('stool');model('potted_plant_04',(-1.15,.43,st),0,1,root=L)
model('plunger',(1.12,.74,0),0,1,rot=(-.22,.10,.4))
duck=model('rubber_duck_toy',(0,0,0),-.5 if a.cam=='wide' else .35,1);S.view_layers[0].update()
dm=[o for o in bpy.data.objects if o.type=='MESH' and 'duck' in o.name.lower()];dz=[(o.matrix_world@Vector(c)) for o in dm for c in o.bound_box];dh=max(p.z for p in dz)-min(p.z for p in dz);duck.scale=(.13/dh,)*3
for o in dm:                                   # the film look washes yellow out in sunlight, so deepen it
    for m in o.data.materials:
        t=m.node_tree;b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED');k=b.inputs['Base Color'].links
        if k:
            src=k[0].from_socket;h=t.nodes.new('ShaderNodeHueSaturation');h.inputs['Hue'].default_value=.522;h.inputs['Saturation'].default_value=1.25;h.inputs['Value'].default_value=.72;t.links.new(src,h.inputs['Color']);t.links.new(h.outputs[0],b.inputs['Base Color'])
# a towel over the rim
def towel():
    me=bpy.data.meshes.new('towel');vs=[];fs=[];nu,nv=36,60;q=inner(1);ho=q[1]+.062
    for j in range(nv+1):
        s=j/nv*.62
        for i in range(nu+1):
            x=-.52+.30*i/nu+.006*math.sin(j*.3);w=.006*math.sin(i*.75+.5)*min(1,abs(s-.30)*6)+.004*math.sin(i*1.9+j*.05)
            if s<.27:y,z=-ho-.006+w,H+.024-(.27-s)
            elif s<.35:t_=(s-.27)/.08*math.pi;y,z=-q[1]-.03-.038*math.cos(t_),H+.026+.018*math.sin(t_)
            else:y,z=-q[1]+.014+w*.5+(s-.35)*.13,H+.024-(s-.35)*.6
            vs.append((x,y,z))
    for j in range(nv):
        for i in range(nu):k=j*(nu+1)+i;fs.append((k,k+1,k+nu+2,k+nu+1))
    me.from_pydata(vs,[],fs);uv=me.uv_layers.new()
    for l in me.loops:c=vs[l.vertex_index];uv.data[l.index].uv=(c[0],c[2]+c[1])
    m=texmat('towel',f'{L}/tex/fabric_pattern_05' if 0 else f'{L}/tex/denim_fabric',.16,tint=(1,1,1),rough=.95,sat=0,val=3.2,bump=1.2);me.materials.append(m);o=smooth(link(bpy.data.objects.new('towel',me)));so=o.modifiers.new('s','SOLIDIFY');so.thickness=.007;return o
towel()
# water
wm=bpy.data.materials.new('water');wm.use_nodes=True;t=wm.node_tree;n=t.nodes;n.clear();out=n.new('ShaderNodeOutputMaterial');gl=n.new('ShaderNodeBsdfGlass');gl.inputs['IOR'].default_value=1.33;gl.inputs['Roughness'].default_value=0;tr=n.new('ShaderNodeBsdfTransparent');lp=n.new('ShaderNodeLightPath');ms=n.new('ShaderNodeMixShader');mm=n.new('ShaderNodeMath');mm.operation='MAXIMUM';t.links.new(lp.outputs['Is Shadow Ray'],mm.inputs[0]);t.links.new(lp.outputs['Is Diffuse Ray'],mm.inputs[1]);t.links.new(mm.outputs[0],ms.inputs[0]);t.links.new(gl.outputs[0],ms.inputs[1]);t.links.new(tr.outputs[0],ms.inputs[2]);t.links.new(ms.outputs[0],out.inputs[0])
nz=n.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=7;nz.inputs['Detail'].default_value=2;tc=n.new('ShaderNodeTexCoord');t.links.new(tc.outputs['Object'],nz.inputs[0]);bu=n.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.28;bu.inputs['Distance'].default_value=.02;t.links.new(nz.outputs[0],bu.inputs['Height']);t.links.new(bu.outputs[0],gl.inputs['Normal'])
water=None
def set_level(lv):
    global water
    if water:bpy.data.objects.remove(water);water=None
    z=z_of(lv) if lv>0 else 0;dep.inputs[0].default_value=z if lv>0 else 0
    duck.hide_render=False
    for o in dm:o.hide_render=lv<.07
    if lv<=0:return
    k=(z-Z0)/(H-Z0);q=inner(k);r=[(x,y,z) for x,y,_ in ring(z,q[0]+.002,q[1]+.002,q[2])];me=bpy.data.meshes.new('w');me.from_pydata(r,[],[tuple(range(len(r)))]);me.materials.append(wm);water=link(bpy.data.objects.new('water',me))
    duck.location=(.22-.12*lv,.03+.05*lv,z-.028-min(p.z for p in dz)*.13/dh)
    duck.rotation_euler=(0,.03,(-.5 if a.cam=='wide' else .35)+lv*1.1)
# light: late sun through a window on the left, soft sky, a little fill
sun=bpy.data.lights.new('sun','SUN');sun.energy=6.5;sun.angle=.012;sun.color=(1,.83,.62);so=link(bpy.data.objects.new('sun',sun));so.rotation_euler=Vector((.80,.62,-.62)).to_track_quat('-Z','Y').to_euler()
black=mat('gobo',(.5,.5,.5),1)
# window frame between sun and room: rays travel d; the frame is a wall at x=-2.6 with holes
def gob(y0,y1,z0,z1):
    o=plane('g',(-2.6,y0,z0),(0,y1-y0,0),(0,0,z1-z0),black);o.visible_camera=False;o.visible_glossy=False;o.visible_diffuse=False;return o
wy,wz,ww,wh=-1.75,1.45,1.30,1.50
gob(-8,wy-ww/2,-1,7);gob(wy+ww/2,8,-1,7);gob(wy-ww/2,wy+ww/2,-1,wz);gob(wy-ww/2,wy+ww/2,wz+wh,7);gob(wy-.03,wy+.03,wz,wz+wh);gob(wy-ww/2,wy+ww/2,wz+wh*.5-.03,wz+wh*.5+.03)
def area_(loc,to,size,e,col):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size,l.size_y=size;l.energy=e;l.color=col;o=link(bpy.data.objects.new('a',l));o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
area_((-2.5,-1.4,2.1),(0,.2,.5),(1.6,1.8),62,(.80,.90,1));area_((2.6,-2.6,2.6),(0,.3,.4),(2.5,2.5),26,(1,.9,.8))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;t=w.node_tree;ev=t.nodes.new('ShaderNodeTexEnvironment');ev.image=bpy.data.images.load(f'{R}/hdr/bathroom.hdr');t.links.new(ev.outputs[0],t.nodes['Background'].inputs[0]);t.nodes['Background'].inputs[1].default_value=.28
cam=bpy.data.cameras.new('c');co=link(bpy.data.objects.new('c',cam));S.camera=co
if a.cam=='wide':co.location=(-.25,-2.55,2.75);to=(0,.02,.60);cam.lens=33;cam.shift_y=.115;cam.shift_x=-.07;S.render.resolution_x,S.render.resolution_y=1920,1200
else:co.location=(-.85,-2.05,2.65);to=(-.03,.10,.66);cam.lens=39;cam.shift_y=.17;S.render.resolution_x,S.render.resolution_y=1080,1920;cam.sensor_fit='HORIZONTAL';cam.sensor_width=24
co.rotation_euler=(Vector(to)-co.location).to_track_quat('-Z','Y').to_euler()
cam.dof.use_dof=True;cam.dof.focus_distance=(Vector((0,-.1,.6))-co.location).length;cam.dof.aperture_fstop=5.6
S.render.engine='CYCLES';C=S.cycles;C.samples=a.samples;C.use_denoising=True;C.max_bounces=8;C.transmission_bounces=6;C.caustics_refractive=False;C.caustics_reflective=False;C.sample_clamp_indirect=4;S.render.use_persistent_data=True
try:
    p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices()
    for d in p.devices:d.use=True
    C.device='GPU'
except Exception as x:print('CPU',x)
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.35
S.render.resolution_percentage=int(100*a.scale);S.render.image_settings.file_format='PNG'
from bpy_extras.object_utils import world_to_camera_view as wc
S.view_layers[0].update()
q=inner(1);P=[wc(S,co,Vector((x,y,z))) for z in (Z0,H+.16) for x,y,_ in ring(0,q[0],q[1],q[2])];bb=[min(p.x for p in P),max(p.x for p in P),min(p.y for p in P),max(p.y for p in P)];print('CROP',json.dumps(bb))
if a.crop:S.render.use_border=True;S.render.use_crop_to_border=True;S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=bb
for lv in map(float,a.levels.split(',')):
    set_level(lv);S.render.filepath=f'{a.out}-{a.cam}-{round(lv*100):03d}.png';bpy.ops.render.render(write_still=True)
