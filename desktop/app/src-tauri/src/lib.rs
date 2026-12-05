//! CHANGE_ME_app_name para computador: uma janela com CHANGE_ME_host dentro.
//!
//! - Abre na página local `www/index.html`, que segue para o site quando há
//!   internet e mostra "Sem conexão" (tentando de novo sozinha) quando não há.
//! - Só o site da CHANGE_ME_app_name navega dentro da janela; qualquer outro endereço abre
//!   no navegador do sistema.
//! - O site se reconhece aqui pelo "CHANGE_ME_ua_marker" no `navigator.userAgent`
//!   (src/app/lib/appLoja.ts no web-client): tira o login com o Google, que
//!   não funciona em janela embutida. A cobrança segue igual ao site.
//! - Downloads (CSV, exportações) vão para a pasta Downloads e a pasta abre.
//! - Abre junto com o computador (ligado na primeira vez que roda). O ícone
//!   da bandeja tem a opção marcada para desligar. Quando é o sistema que
//!   abre, a janela começa minimizada.

use std::path::{Path, PathBuf};
use std::sync::Mutex;

use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::{DownloadEvent, NewWindowResponse};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_opener::OpenerExt;

const HOST: &str = "CHANGE_ME_host";

/// Marca o user agent visto pelo JavaScript do site, sem trocar o do motor
/// (o cabeçalho HTTP segue o padrão da web view do sistema).
const MARCA: &str = r#"
(function () {
  try {
    var ua = navigator.userAgent;
    if (ua.indexOf("CHANGE_ME_ua_marker") === -1) {
      Object.defineProperty(Navigator.prototype, "userAgent", {
        configurable: true,
        get: function () { return ua + " CHANGE_ME_ua_marker"; }
      });
    }
  } catch (e) {}
})();
"#;

/// Endereços que ficam dentro da janela: a página local de abertura, o site
/// da CHANGE_ME_app_name e o que a própria página cria (about:blank, blob:, data:).
fn fica_dentro(url: &Url) -> bool {
    match url.scheme() {
        "tauri" | "about" | "blob" | "data" => true,
        "http" | "https" => matches!(url.host_str(), Some(h) if h == HOST || h == "tauri.localhost"),
        _ => false,
    }
}

fn abrir_fora(app: &tauri::AppHandle, url: &Url) {
    if matches!(url.scheme(), "http" | "https" | "mailto" | "tel") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}

/// `pasta/nome.ext`, ou `nome (1).ext`, `nome (2).ext`… se já existir.
fn livre(pasta: &Path, nome: &str) -> PathBuf {
    let alvo = pasta.join(nome);
    if !alvo.exists() {
        return alvo;
    }
    let p = Path::new(nome);
    let base = p.file_stem().and_then(|s| s.to_str()).unwrap_or("arquivo");
    let ext = p.extension().and_then(|s| s.to_str());
    (1..1000)
        .map(|i| match ext {
            Some(e) => pasta.join(format!("{base} ({i}).{e}")),
            None => pasta.join(format!("{base} ({i})")),
        })
        .find(|c| !c.exists())
        .unwrap_or(alvo)
}

/// Argumento que o sistema passa quando abre o app no login.
const AO_INICIAR: &str = "--ao-iniciar";

/// Instalado pela Microsoft Store (MSIX): lá o abrir com o computador é a
/// StartupTask do manifesto (desligável em Configurações → Apps →
/// Inicialização); a chave Run do registro não vale dentro do pacote.
fn da_loja() -> bool {
    cfg!(windows)
        && std::env::current_exe()
            .map(|p| p.to_string_lossy().to_lowercase().contains("\\windowsapps\\"))
            .unwrap_or(false)
}

/// Na primeira vez liga o abrir com o computador; depois respeita a escolha.
/// Se está ligado, grava de novo o caminho atual (o portátil pode ter mudado
/// de pasta).
fn preparar_inicio(app: &AppHandle) {
    if da_loja() {
        return;
    }
    let auto = app.autolaunch();
    let Ok(pasta) = app.path().app_config_dir() else { return };
    let marca = pasta.join("abrir-com-o-sistema");
    if !marca.exists() {
        if auto.enable().is_ok() {
            let _ = std::fs::create_dir_all(&pasta);
            let _ = std::fs::write(&marca, "1");
        }
    } else if auto.is_enabled().unwrap_or(false) {
        let _ = auto.enable();
    }
}

fn mostrar(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn bandeja(app: &AppHandle) -> tauri::Result<()> {
    let ligado = app.autolaunch().is_enabled().unwrap_or(false);
    let abrir = MenuItem::with_id(app, "abrir", "Abrir a CHANGE_ME_app_name", true, None::<&str>)?;
    let inicio = CheckMenuItem::with_id(app, "inicio", "Abrir ao ligar o computador", true, ligado, None::<&str>)?;
    let sair = MenuItem::with_id(app, "sair", "Sair", true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let menu = if da_loja() {
        Menu::with_items(app, &[&abrir, &sep, &sair])?
    } else {
        Menu::with_items(app, &[&abrir, &inicio, &sep, &sair])?
    };
    let item = inicio.clone();
    let mut b = TrayIconBuilder::with_id("main")
        .tooltip("CHANGE_ME_app_name")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, ev| match ev.id().as_ref() {
            "abrir" => mostrar(app),
            "sair" => app.exit(0),
            "inicio" => {
                let auto = app.autolaunch();
                let quer = !auto.is_enabled().unwrap_or(false);
                let _ = if quer { auto.enable() } else { auto.disable() };
                let _ = item.set_checked(auto.is_enabled().unwrap_or(quer));
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, ev| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                mostrar(tray.app_handle());
            }
        });
    if let Some(icone) = app.default_window_icon() {
        b = b.icon(icone.clone());
    }
    b.build(app)?;
    Ok(())
}

#[derive(Default)]
struct UltimoDownload(Mutex<Option<PathBuf>>);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // um app só: abrir de novo traz a janela que já está aberta
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| mostrar(app)))
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .arg(AO_INICIAR)
                .build(),
        )
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_opener::init())
        .manage(UltimoDownload::default())
        .setup(|app| {
            preparar_inicio(app.handle());
            bandeja(app.handle())?;
            let pelo_sistema = std::env::args().any(|a| a == AO_INICIAR);
            let h_nav = app.handle().clone();
            let h_nova = app.handle().clone();

            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("CHANGE_ME_app_name")
                .inner_size(1360.0, 860.0)
                .min_inner_size(900.0, 600.0)
                .center()
                .initialization_script(MARCA)
                .on_navigation(move |url| {
                    if fica_dentro(url) {
                        return true;
                    }
                    abrir_fora(&h_nav, url);
                    false
                })
                .on_new_window(move |url, _features| {
                    // window.open("", "_blank") do próprio site (imprimir, fatura): janela do app
                    if fica_dentro(&url) {
                        return NewWindowResponse::Allow;
                    }
                    abrir_fora(&h_nova, &url);
                    NewWindowResponse::Deny
                })
                .on_download(move |webview, evento| {
                    let app = webview.app_handle();
                    match evento {
                        DownloadEvent::Requested { destination, .. } => {
                            if let Ok(pasta) = app.path().download_dir() {
                                let nome = destination
                                    .file_name()
                                    .and_then(|n| n.to_str())
                                    .filter(|n| !n.is_empty())
                                    .unwrap_or("arquivo")
                                    .to_string();
                                *destination = livre(&pasta, &nome);
                                *app.state::<UltimoDownload>().0.lock().unwrap() = Some(destination.clone());
                            }
                        }
                        DownloadEvent::Finished { path, success, .. } => {
                            // no macOS `path` vem vazio: usa o destino guardado
                            let feito = path.or_else(|| app.state::<UltimoDownload>().0.lock().unwrap().take());
                            if success {
                                if let Some(p) = feito {
                                    let _ = app.opener().reveal_item_in_dir(p);
                                }
                            }
                        }
                        _ => {}
                    }
                    true
                })
                .build()?;
            if pelo_sistema {
                let _ = app.get_webview_window("main").map(|w| w.minimize());
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("erro ao abrir a CHANGE_ME_app_name");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn so_o_site_e_a_pagina_local_ficam_dentro() {
        for u in [
            "https://CHANGE_ME_host/inicio",
            "tauri://localhost/index.html",
            "http://tauri.localhost/index.html",
            "about:blank",
        ] {
            assert!(fica_dentro(&Url::parse(u).unwrap()), "{u}");
        }
        for u in [
            "CHANGE_ME_homepage/",
            "https://www.asaas.com/i/123",
            "https://CHANGE_ME_host.evil.com/",
            "mailto:contato@example.com",
        ] {
            assert!(!fica_dentro(&Url::parse(u).unwrap()), "{u}");
        }
    }

    #[test]
    fn download_nao_sobrescreve() {
        let pasta = std::env::temp_dir().join(format!("dl-test-{}", std::process::id()));
        std::fs::create_dir_all(&pasta).unwrap();
        assert_eq!(livre(&pasta, "horas.csv"), pasta.join("horas.csv"));
        std::fs::write(pasta.join("horas.csv"), "x").unwrap();
        assert_eq!(livre(&pasta, "horas.csv"), pasta.join("horas (1).csv"));
        std::fs::remove_dir_all(&pasta).unwrap();
    }
}
