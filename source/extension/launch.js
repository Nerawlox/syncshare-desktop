(() => {
  const panels = new Map();
  browser.windows.onRemoved.addListener(id => {
    for (const [tab, win] of panels) if (win === id) panels.delete(tab);
  });
  const busy = new Set();
  async function fallback(tab){
    if (busy.has(tab.id)) return;
    busy.add(tab.id);
    try {
      const id = panels.get(tab.id);
      if (id !== undefined) {
        try {
          await browser.windows.update(id, {focused:true});
          return;
        } catch { panels.delete(tab.id); }
      }
      const win = await browser.windows.create({
        url: browser.runtime.getURL('html/popup/sidebar.html') + '?tab=' + tab.id,
        type:'popup', width:460, height:720
      });
      panels.set(tab.id, win.id);
    } finally { busy.delete(tab.id); }
  }
  let host, page, chosen, timer;
  function detach(){
    clearTimeout(timer);
    const old=page;
    page=null;
    old?.disconnect();
  }
  function bind(){
    detach();
    if(!host||!chosen)return;
    host.postMessage({message:'Подключение к тесту…'});
    const port=page=browser.tabs.connect(chosen.id,{name:'desktop-v1',frameId:0});
    timer=setTimeout(()=>{if(port===page)host.postMessage({message:'Откройте страницу вопросов. Проверьте настройки SyncShare в меню значка.'})},8000);
    port.onMessage.addListener(data=>{
      if(port!==page)return;
      clearTimeout(timer);
      host.postMessage(data);
    });
    port.onDisconnect.addListener(()=>{
      if(port!==page)return;
      clearTimeout(timer);
      page=null;
      host.postMessage({message:'Ожидаю страницу вопросов в выбранной вкладке'});
    });
  }
  browser.tabs.onUpdated.addListener((id,change)=>{
    if(chosen?.id!==id||!host)return;
    if(change.status==='loading'){detach();host.postMessage({message:'Страница меняется…'})}
    if(change.status==='complete')bind();
  });
  browser.tabs.onRemoved.addListener(id=>{
    if(chosen?.id===id){detach();host?.disconnect();host=chosen=null}
  });
  browser.contextMenus.create({id:'original-panel',contexts:['browser_action'],title:'Открыть панель и настройки Firefox'});
  browser.contextMenus.onClicked.addListener((info,tab)=>{if(info.menuItemId==='original-panel')fallback(tab)});
  browser.browserAction.onClicked.addListener(tab=>{
    chosen=tab;
    if(host){host.postMessage({kind:'focus'});bind();return}
    let started=false;
    try{
      const current=host=browser.runtime.connectNative('local.syncshare.desktop');
      current.onMessage.addListener(m=>{if(m.ready&&host===current){started=true;bind()}});
      current.onDisconnect.addListener(()=>{
        if(host!==current)return;
        detach();host=null;
        if(!started&&chosen)fallback(chosen);
      });
    }catch{host=null;fallback(tab)}
  });
})();

