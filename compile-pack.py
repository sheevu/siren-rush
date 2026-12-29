"""Compile user-authored primitive calls, without Blender or mesh imports."""
import json, sys, types, random
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv)>1 else "../Lucknow_Ambulance_3D_Pack/source")
sys.path.insert(0,str(root.resolve()))
lib = sys.modules["lib"] = types.ModuleType("lib")
class Model:
    def __init__(self,name,*args,**kwargs):
        self.name,self.ops,self.parts = name,[],{}
    def part(self,*args,**kwargs): return self
    def normalize(self,*args,**kwargs): return self
    def box(self,x,y,z,w,h,d,color,b=None,r=None,glow=False):
        self.ops.append(["b",color,x,y,z,w,h,d,r])
        return self
    def cyl(self,x,y,z,r,h,color,axis="y",seg=16,r2=None,glow=False):
        self.ops.append(["c",color,x,y,z,r,h,axis,seg,r2])
        return self
    def ball(self,x,y,z,rx,ry,rz,color,sub_=1,glow=False):
        self.ops.append(["s",color,x,y,z,rx,ry,rz])
        return self
    def prism(self,pts2d,z,depth,color,plane="xy",glow=False):
        self.ops.append(["p",color,pts2d,z,depth,plane])
        return self
    def bar(self,p0,p1,t,color):
        self.ops.append(["l",color,p0,p1,t])
        return self
    def torus(self,x,y,z,R,r,color,axis="z",seg=24,side=6,glow=False):
        self.ops.append(["t",color,x,y,z,R,r,axis])
        return self
    def text(self,x,y,z,w,h,lines,face="+z",fg="#ffffff",bg="#0b6b3a",**kwargs):
        self.ops.append(["a",fg,x,y,z,w,h,lines,face,bg])
        return self
lib.Model=Model
from characters import all_characters
from vehicles import all_vehicles
from world import all_environment,all_props,all_ui
random.seed(108)
data={m.name:m.ops for fn in (all_characters,all_vehicles,all_environment,all_props,all_ui) for m in fn()}
assert len(data)==102 and all(data.values())
Path("recipes.json").write_text(json.dumps(data,separators=(",",":")),encoding="utf8")
