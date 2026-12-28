import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {invoke} from '@tauri-apps/api/core'
import {LogicalSize} from '@tauri-apps/api/dpi'
import {Pin,Sun,Moon,ChevronDown,ChevronLeft,ChevronRight,Check,Search,X,GripVertical,AudioLines,SlidersHorizontal} from 'lucide-react'
import {getCurrentWindow} from '@tauri-apps/api/window'
import '@fontsource-variable/manrope'
import './style.css'

type Answer={target?:string,label:string,correctness:number,checked?:boolean,confidence?:number,count?:number}
type Question={id:string,text:string,answers:Answer[],note?:string}
type Feed={rows?:Question[],message?:string}
const sample:Feed={rows:[
 {id:'1',text:'Какая планета находится ближе всего к Солнцу?',answers:[{label:'Меркурий',correctness:2,confidence:1,count:28},{label:'Венера',correctness:0,count:2}]},
 {id:'2',text:'Какой океан самый глубокий на Земле?',answers:[{label:'Тихий океан',correctness:-1,confidence:0.87,count:13}]},
 {id:'3',text:'Сколько спутников у Марса?',answers:[],note:'Нет данных'}]}
const win=getCurrentWindow()
function label(a:Answer){
 return (a.target&&a.target!==a.label?a.target+' · ':'')+(a.checked===false?'Не выбирать · ':a.checked?'Выбрать · ':'')+a.label
}
function App(){
 const [feed,setFeed]=useState<Feed>({})
 const [demo,setDemo]=useState(false)
 const [index,select]=useState(0)
 const [open,expand]=useState(false)
 const [view,setView]=useState<'answers'|'settings'|'search'>('answers')
 const [filter,search]=useState('')
 const [pin,setPin]=useState(true)
 const [dark,setDark]=useState(localStorage.theme!=='light')
 const [opacity,tint]=useState(Number(localStorage.opacity)||80)
 const [scale,zoom]=useState(Number(localStorage.scale)||100)
 const {rows=[],message}=demo?sample:feed
 const q=rows[index]??rows[0]
 const correct=q?.answers.filter(a=>a.correctness===2)??[]
 const best=correct[0]??q?.answers.find(a=>a.correctness!==0)
 const title=best?label(best):q?.note||(q?'Нет верного ответа':message||'SyncShare')
 function choose(i:number){
  select(i);setView('answers');search('')
 }
 useEffect(()=>{
  localStorage.theme=dark?'dark':'light'
  localStorage.opacity=opacity
  localStorage.scale=scale
 },[dark,opacity,scale])
 useEffect(()=>{
  let since=0
  const timer=setInterval(async()=>{
   try{
    const result=await invoke<[number,Feed]|null>('snapshot',{since})
    if(result&&result[0]>since){
     since=result[0];setFeed(result[1]);setDemo(false)
     if(!result[1].rows)choose(0)
    }
   }catch(error){clearInterval(timer);console.error(error);setFeed({message:'Нет связи с приложением'})}
  },320)
  const observer=new ResizeObserver(([entry])=>{
   win.setSize(new LogicalSize(404,Math.ceil(entry.contentRect.height)+12))
  })
  observer.observe(document.querySelector('main')!)
  return ()=>{clearInterval(timer);observer.disconnect()}
 },[])
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){expand(false);setView('answers')}
   if(e.target instanceof HTMLInputElement)return
   if(e.key==='ArrowRight'&&index+1<rows.length)choose(index+1)
   if(e.key==='ArrowLeft'&&index>0)choose(index-1)
  }
  window.addEventListener('keydown',key)
  return ()=>window.removeEventListener('keydown',key)
 },[index,rows.length])
 return <main className={(dark?'night':'day')+(open?' expanded':'')} style={{'--alpha':opacity/100,fontSize:scale*.16+'px'} as React.CSSProperties}>
 <header>
 <span className="grip" title="Перетащить" onMouseDown={e=>{if(e.button===0)win.startDragging()}}><GripVertical/></span>
 {q?<button className="number" title="Все вопросы" onClick={()=>{expand(true);setView('search')}}>№{q.id}</button>:<AudioLines className="mark"/>}
 <button className="title" title={title} aria-expanded={open} onClick={()=>{expand(!open);setView('answers')}}>
 {best&&<span className={correct.length?'yes':'maybe'} title={correct.length?'Верно':'Вариант без подтверждения'}>{correct.length?<Check/>:'?'}</span>}
 <strong>{title}</strong>{correct.length>1&&<small>+{correct.length-1}</small>}
 </button>
 {rows.length>1&&<><button title="Предыдущий вопрос" disabled={!index} onClick={()=>choose(index-1)}><ChevronLeft/></button>
 <button title="Следующий вопрос" disabled={index>=rows.length-1} onClick={()=>choose(index+1)}><ChevronRight/></button></>}
 {!q&&!message&&!open&&<button className="example" onClick={()=>setDemo(true)}>Пример</button>}
 <button title={open?'Свернуть':'Подробнее'} aria-expanded={open} onClick={()=>{expand(!open);setView('answers')}}><ChevronDown className={open?'rotate-180':''}/></button>
 <button title="Скрыть в трей" onClick={()=>win.hide()}><X/></button>
 </header>
 {open&&<>
 <section key={view+index}>
 {view==='settings'?<>
 <label>Прозрачность<input type="range" min="0" max="45" value={100-opacity} onChange={e=>tint(100-Number(e.target.value))}/><output>{100-opacity}%</output></label>
 <label>Размер текста<input type="range" min="85" max="125" step="5" value={scale} onChange={e=>zoom(+e.target.value)}/><output>{scale}%</output></label>
 </>:view==='search'?<>
 <input autoFocus type="search" placeholder="Номер или текст вопроса" value={filter} onChange={e=>search(e.target.value)}/>
 {rows.map((r,i)=>(r.id+' '+r.text).toLowerCase().includes(filter.toLowerCase())&&<button key={i} className="result" onClick={()=>choose(i)}>№{r.id} · {r.text||'Вопрос в Firefox'}</button>)}
 {!rows.some(r=>(r.id+' '+r.text).toLowerCase().includes(filter.toLowerCase()))&&<p>Ничего не найдено</p>}
 </>:q?<>
 <h1>{q.text||'Условие в Firefox'}</h1>
 {q.note&&<p>{q.note}</p>}
 {q.answers.map((a,i)=><div className="answer" key={i}>
 <b className={a.correctness===2?'yes':''}>{label(a)}</b>
 <p>{['Неверно','Частично верно','Верно'][a.correctness]??'Без подтверждения'}{a.confidence!=null&&' · Уверенность '+Math.round(a.confidence*100)+'%'}{a.count!=null&&' · Выбрали '+a.count}</p>
 </div>)}</>:<p>{message||'Откройте вопросы в Firefox и нажмите на значок SyncShare Desktop.'}</p>}
 </section>
 <footer>
 {demo?<button onClick={()=>{setDemo(false);choose(0)}}>Выйти из примера</button>:<small>{q?'Вопрос '+(index+1)+' из '+rows.length:'SyncShare Desktop'}</small>}
 <span className="grow"/>
 {q&&<button title="Поиск" aria-pressed={view==='search'} onClick={()=>setView(view==='search'?'answers':'search')}><Search/></button>}
 <button title="Поверх окон" aria-pressed={pin} onClick={async()=>{await win.setAlwaysOnTop(!pin);setPin(!pin)}}><Pin/></button>
 <button title="Сменить тему" onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</button>
 <button title="Настройки" aria-pressed={view==='settings'} onClick={()=>setView(view==='settings'?'answers':'settings')}><SlidersHorizontal/></button>
 </footer></>}
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)


