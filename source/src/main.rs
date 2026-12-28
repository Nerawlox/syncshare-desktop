#![windows_subsystem = "windows"]
use std::{io::{self, Read, Write}, sync::Mutex};
use serde_json::Value;
use tauri::{Manager, State};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle,
};

fn show_island(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn toggle_island(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false) {
            let _ = window.hide();
        } else {
            show_island(app);
        }
    }
}

fn install_tray(app: &tauri::App) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "toggle", "Показать или скрыть островок", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Выйти из SyncShare", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle, &quit])?;
    TrayIconBuilder::with_id("syncshare")
        .tooltip("SyncShare Desktop")
        .icon(app.default_window_icon().expect("Missing icon.ico").clone())
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "toggle" => toggle_island(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event {
                toggle_island(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}
#[derive(Default)]
struct Feed(Mutex<(u64,Value)>);
#[tauri::command]
fn snapshot(feed:State<Feed>, since:u64)->Option<(u64,Value)>{
 let data=feed.0.lock().ok()?;
 (data.0!=since).then(||data.clone())
}
fn receive(mut reader:impl Read)->io::Result<Value>{
 let mut header=[0;4]; reader.read_exact(&mut header)?;
 let length=u32::from_le_bytes(header) as usize;
 if length>4_194_304{return Err(io::ErrorKind::InvalidData.into())}
 let mut buf=vec![0;length]; reader.read_exact(&mut buf)?;
 Ok(serde_json::from_slice(&buf)?)
}
fn main(){
 let native=std::env::args().skip(1).any(|s|s=="syncshare-window@local.invalid"||s=="--native");
 tauri::Builder::default().manage(Feed::default()).invoke_handler(tauri::generate_handler![snapshot])
 .setup(move |app|{
   install_tray(app)?;
   if native{
    let handle=app.handle().clone();
    std::thread::spawn(move || {
     let mut out=io::stdout().lock();
     let ready=br#"{"ready":true}"#;
     let _=out.write_all(&(ready.len() as u32).to_le_bytes()).and_then(|_|out.write_all(ready)).and_then(|_|out.flush());
     let mut input=io::stdin().lock();
     while let Ok(msg)=receive(&mut input){
      if msg["kind"]=="focus"{
       show_island(&handle);
      }else{
       let feed=handle.state::<Feed>();
       let mut current=feed.0.lock().unwrap();
       current.0+=1;current.1=msg;
      }
     }
     handle.exit(0);
    });
   }
   Ok(())
 }).run(tauri::generate_context!()).expect("SyncShare Desktop");
}

