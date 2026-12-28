
(() => {
  const ready = new Promise(resolve => { globalThis.ssDesktopReady = resolve; });
  browser.runtime.onConnect.addListener(async port => {
    if (port.name !== "desktop-v1" || port.sender.id !== browser.runtime.id) return;
    let active=true;
    port.onDisconnect.addListener(()=>active=false);
    const solutions=await ready;
    if(!active)return;
    const rows=solutions.map(({question:q},index)=>{
      const read=s=>q.containerElement?.querySelector(s)?.textContent?.trim()||'';
      return {id:read('.qno')||String(index+1),text:read('.qtext').slice(0,2000),answers:[],note:'Загрузка…'};
    });
    function push(){
      if(active)try{port.postMessage({rows,message:rows.length?'':'Нет поддерживаемых вопросов'})}catch{active=false}
    }
    push();
    solutions.forEach(async (item,index)=>{
      const row=rows[index];
      try{
        await item.load();
        if(!active)return;
        item.desktopSnapshot();
        const all=item.ordinary?.answers||[];
        const seen=new Map();
        for(const a of all){
          const {label,correctness,confidence,count,checked}=a;
          const target=typeof a.target==='string'?a.target:'';
          const key=JSON.stringify([target,label,checked,correctness]);
          const old=seen.get(key);
          seen.set(key,{label:String(label).slice(0,1200),target,correctness,checked,
            confidence:confidence??old?.confidence,count:count??old?.count});
        }
        row.answers=[...seen.values()].sort((a,b)=>b.correctness-a.correctness||(b.confidence||0)-(a.confidence||0));
        row.note=item.ordinary?.lock|| (row.answers.length?'':item.status==='error'?'Ошибка запроса':'Нет данных');
      }catch{row.note='Не удалось прочитать ответы'}
      push();
    });
  });
})();


