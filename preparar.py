"""Uso: python preparar.py ruta/a/data informe.zip. Requiere NumPy y pandas."""
import sys, pathlib, numpy as np, json, pandas as pd
root=pathlib.Path(sys.argv[1])
meta=json.loads((root/'meta.json').read_text(encoding='utf8'))
m,p=[meta['grids'][key] for key in ['medio','pit']]
assert (m['nx'],m['ny'],m['dx'],p['dx'],p['nx'],p['ny'])==(382,442,1,.5,361,361)
assert meta['grid_enc']==dict(zbase=150.,scale=400.,nodata=65535)
assert p['x0']-m['x0']==100 and p['y0']-m['y0']==189
z=np.fromfile(root/'terreno_medio.bin','<u2').reshape(442,382)
pit=np.fromfile(root/'pit_meses.bin','<u2').reshape(7,361,361)
# Los centros de celda se encuentran a 1,3,... m del origen suroeste
y,x=np.mgrid[1:440:2,1:380:2]
inside=(x>=100)&(x<=280)&(y>=189)&(y<=369)
idx=np.where(inside)
arr=z[y,x].copy()
with open('alturas.bin','wb') as f:
 arr[idx]=0
 f.write(arr.tobytes())
 for step in pit:f.write(step[2*(y[idx]-189),2*(x[idx]-100)].tobytes())
df=pd.read_csv(sys.argv[2],parse_dates=['Fecha'])
assert df.CodigoEstacion.eq(23125130).all() and df.Unidad.eq('mm').all() and df.Variable.eq('PRECIPITACION').all()
assert df.Fecha.is_unique and df.Valor.ge(0).all() and df.Parametro.nunique()==1
wet=df[df.Valor>=1].Valor
print(len(df),df.Fecha.min(),df.Fecha.max(),df.NivelAprobacion.value_counts(),len(wet),wet.quantile([.5,.9,.95,.99]),df.loc[df.Valor.idxmax()])
print('Celdas',np.sum(arr!=65535),'area',4*np.sum(arr!=65535),'bytes',pathlib.Path('alturas.bin').stat().st_size)

# El vuelo conserva los nodos originales de 3 m. Los centros se usan como centros de celda.
import shutil
rg=meta['grids']['regional']
assert (rg['nx'],rg['ny'],rg['dx'],rg['x0'],rg['y0'])==(558,529,3,1031230,1206490)
shutil.copyfile(root/'orto_regional.jpg','vuelo.jpg')
shutil.copyfile(root/'orto_medio.jpg','orto.jpg')
shutil.copyfile(root/'terreno_regional.bin','regional.bin')
# Sustituir la ventana de diseño por la superficie del mes solicitado en el cliente
y,x=np.mgrid[0:529,0:558]
px=(x*3+rg['x0']-p['x0'])*2
py=(y*3+rg['y0']-p['y0'])*2
mask=(px>=0)&(py>=0)&(px<=360)&(py<=360)
pit[:,py[mask].astype(int),px[mask].astype(int)].astype('<u2').tofile('etapas.bin')
print('Nodos regionales en el diseño',mask.sum())