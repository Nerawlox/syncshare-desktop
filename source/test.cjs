const {spawn}=require('node:child_process'), assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
let connect,action,hostReady,relay,sent,updated,closed
const listener=f=>({addListener:f})
const api={runtime:{id:'syncshare-window@local.invalid',onConnect:listener(f=>connect=f),connectNative(){return {onMessage:listener(f=>hostReady=f),onDisconnect:listener(()=>{}),postMessage(x){sent=x}}}},
tabs:{onRemoved:listener(()=>{}),onUpdated:listener(f=>updated=f),connect(id,{name}){
assert.equal(id,7)
const page={name,sender:{id:api.runtime.id},onDisconnect:listener(f=>closed=f),postMessage(x){relay(x)}}
connect(page)
return {onMessage:listener(f=>relay=f),onDisconnect:listener(()=>{}),disconnect:()=>closed()}
}},windows:{onRemoved:listener(()=>{})},contextMenus:{create(){},onClicked:listener(()=>{})},browserAction:{onClicked:listener(f=>action=f)}}
const content=vm.createContext({browser:api})
vm.runInContext(fs.readFileSync('extension/desktop.js','utf8'),content)
vm.runInNewContext(fs.readFileSync('extension/launch.js','utf8'),{browser:api,setTimeout,clearTimeout})
vm.runInContext(`ssDesktopReady([{question:{containerElement:{querySelector:s=>({textContent:s==='.qno'?'2':'Тест'})}},load:async()=>{},desktopSnapshot(){this.ordinary={answers:[{label:'Ответ',correctness:2,confidence:1},{label:'Ответ',correctness:2,count:24}]}}}])`,content)
action({id:7});hostReady({ready:true})
setImmediate(()=>{
assert.equal(sent.rows[0].answers[0].count,24)
assert.equal(sent.rows[0].answers[0].confidence,1)
assert.equal(sent.rows[0].text,'Тест')
const frame=Buffer.from(JSON.stringify(sent))
updated(7,{status:'loading'})
assert.equal(sent.rows,undefined)
console.log('PASS bridge')
const proc=spawn('../SyncShare Desktop.exe',['native.json',api.runtime.id],{windowsHide:true})
const limit=setTimeout(()=>{proc.kill();throw Error('Timeout')},15000)
let data=Buffer.alloc(0),ok=false
proc.stdout.on('data',buf=>{
 data=Buffer.concat([data,buf])
 if(!ok&&data.length>=4&&data.length>=4+data.readUInt32LE()){
 assert(JSON.parse(data.subarray(4,4+data.readUInt32LE())).ready);ok=true
 const h=Buffer.alloc(4);h.writeUInt32LE(frame.length)
 proc.stdin.write(Buffer.concat([h,frame]))
 setTimeout(()=>proc.stdin.end(),2000)
 }
})
proc.stderr.pipe(process.stderr)
proc.on('exit',code=>{clearTimeout(limit);assert(ok);assert.equal(code,0);console.log('PASS native')})
})
