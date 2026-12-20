import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=new URL('.',import.meta.url)
const rows=JSON.parse(readFileSync(new URL('catalogo.json',dir)))
assert.deepEqual(readdirSync(dir).filter(x=>x.endsWith('.glb')).sort(),rows.map(x=>x.file).sort())
for(const row of rows){
 const b=readFileSync(new URL(row.file,dir))
 assert.equal(b.toString('ascii',0,4),'glTF',row.file)
 assert.equal(b.readUInt32LE(4),2,row.file)
 assert.equal(b.readUInt32LE(8),row.bytes,row.file)
 assert.equal(createHash('sha256').update(b).digest('hex'),row.sha256,row.file)
}
console.log(rows.length,'GLB verificados')
