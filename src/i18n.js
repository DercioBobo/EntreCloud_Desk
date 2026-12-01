// App UI strings (English / European Portuguese). ERPNext itself is translated by the server.
const { app } = require('electron');
const config = require('./config');

const STRINGS = {
  en: {
    // tabs & window
    'tab.loading': 'Loading…',
    'tab.new': 'New tab',
    'tab.reopen': 'Reopen closed tab',
    'tab.close': 'Close tab',
    'tab.reload': 'Reload',
    'tab.duplicate': 'Duplicate',
    'tab.closeOthers': 'Close other tabs',
    'tab.closeRight': 'Close tabs to the right',
    'tab.next': 'Next tab',
    'tab.previous': 'Previous tab',

    // menus
    'menu.file': '&File',
    'menu.changeInstance': 'Change instance…',
    'menu.autoStart': 'Start with Windows',
    'menu.signOut': 'Sign out && clear data…',
    'menu.quit': 'Quit',
    'menu.edit': '&Edit',
    'menu.undo': 'Undo',
    'menu.redo': 'Redo',
    'menu.cut': 'Cut',
    'menu.copy': 'Copy',
    'menu.paste': 'Paste',
    'menu.selectAll': 'Select all',
    'menu.find': 'Find…',
    'menu.view': '&View',
    'menu.reload': 'Reload',
    'menu.forceReload': 'Force reload',
    'menu.devtools': 'Toggle developer tools',
    'menu.actualSize': 'Actual size',
    'menu.zoomIn': 'Zoom in',
    'menu.zoomOut': 'Zoom out',
    'menu.fullscreen': 'Toggle full screen',
    'menu.go': '&Go',
    'menu.back': 'Back',
    'menu.forward': 'Forward',
    'menu.home': 'Home',
    'menu.help': '&Help',
    'menu.language': 'Language',
    'menu.languageAuto': 'Automatic (system)',
    'menu.about': 'About {name}',

    // context menu
    'ctx.openLinkTab': 'Open link in new tab',
    'ctx.openLinkBrowser': 'Open link in browser',
    'ctx.copyLink': 'Copy link address',

    // dialogs
    'dlg.cancel': 'Cancel',
    'dlg.signOut.button': 'Sign out',
    'dlg.signOut.message': 'Sign out and clear saved data?',
    'dlg.signOut.detail': 'This closes all tabs and removes cookies and cached data for this app. You will need to log in again.',
    'dlg.about.detail': 'Version {version}\nElectron {electron}\n\nConnected to: {url}',
    'dlg.about.notSet': '(not set)',
    'dlg.language.message': 'Restart now to change the language?',
    'dlg.language.detail': 'Your open tabs will be restored.',
    'dlg.language.restart': 'Restart',
    'dlg.language.later': 'Later',
    'dlg.hang.message': 'Page unresponsive',
    'dlg.hang.detail': '“{title}” is not responding. You can wait for it, or reload the page.',
    'dlg.hang.wait': 'Wait',
    'dlg.hang.reload': 'Reload',

    // errors
    'err.notAllowed': 'Not allowed.',
    'err.generic': 'Something went wrong. Please try again.',
    'err.enterAddress': 'Please enter your EntreCloud ERP address.',
    'err.invalidAddress': "That doesn't look like a valid web address.",
    'err.httpStatus': 'The server answered with HTTP {status}. Is this an EntreCloud ERP site?',
    'err.notErpnext': "The server responded, but it doesn't look like an EntreCloud ERP site.",
    'err.timeout': 'The server took too long to respond.',
    'err.unreachable': "Couldn't reach {origin}. Check the address and your internet connection.",
    'err.docClosed': 'The document is no longer open.',
    'err.badRange': '"{part}" is not a valid page range.',
    'err.enterPages': 'Enter the pages to print, e.g. 1-3, 5',
    'err.rangeMissing': "Those pages don't exist in this document.",
    'err.printFailed': 'Printing failed.',

    // setup page
    'setup.subtitle': 'Connect to your EntreCloud ERP workspace',
    'setup.label': 'Instance address',
    'setup.placeholder': 'yourcompany.example.com',
    'setup.hint': 'The address you use to open EntreCloud ERP in your browser.',
    'setup.connect': 'Connect',
    'setup.connecting': 'Connecting…',

    // offline / crashed page
    'offline.docTitle': "Can't reach server",
    'offline.title': "Can't reach your EntreCloud ERP server",
    'offline.body': "Check your internet connection. We'll retry automatically when you're back online.",
    'offline.changeInstance': 'Change instance',
    'offline.retry': 'Try again',
    'crashed.docTitle': 'Page stopped working',
    'crashed.title': 'This page stopped working',
    'crashed.body': 'Something went wrong while showing this page. Reload to continue. Unsaved changes on this page may have been lost.',
    'crashed.reload': 'Reload',

    // startup screen
    'splash.loading': 'Loading EntreCloud ERP…',
    'splash.slow': 'Still loading… the connection seems slow.',

    // tab bar
    'shell.back': 'Back (Alt+Left)',
    'shell.forward': 'Forward (Alt+Right)',
    'shell.reload': 'Reload (Ctrl+R)',
    'shell.stop': 'Stop',
    'shell.home': 'Home (Alt+Home)',
    'shell.newTab': 'New tab (Ctrl+T)',
    'shell.closeTab': 'Close tab (Ctrl+W)',

    // find bar
    'find.placeholder': 'Find in page',
    'find.previous': 'Previous (Shift+Enter)',
    'find.next': 'Next (Enter)',
    'find.close': 'Close (Esc)',

    // print preview
    'print.title': 'Print',
    'print.preparing': 'Preparing preview…',
    'print.noPreview': 'No preview',
    'print.couldNotPrepare': 'Could not prepare the preview.',
    'print.destination': 'Destination',
    'print.savePdf': 'Save as PDF',
    'print.pages': 'Pages',
    'print.all': 'All',
    'print.custom': 'Custom',
    'print.rangesPlaceholder': 'e.g. 1-5, 8',
    'print.copies': 'Copies',
    'print.layout': 'Layout',
    'print.portrait': 'Portrait',
    'print.landscape': 'Landscape',
    'print.color': 'Color',
    'print.colorColor': 'Color',
    'print.colorBw': 'Black and white',
    'print.system': 'Print using system dialog…',
    'print.print': 'Print',
    'print.save': 'Save',
    'print.printing': 'Printing…',
    'print.saving': 'Saving…',
    'print.onePage': '1 page',
    'print.nPages': '{n} pages',

    // updates
    'menu.checkUpdates': 'Check for updates…',
    'upd.ok': 'OK',
    'upd.readyMessage': 'Update ready',
    'upd.readyDetail': 'Version {version} has been downloaded. Restart now to install it? Your open tabs will be restored.\n\nIf you choose Later, it will be installed when you close the app.',
    'upd.restart': 'Restart now',
    'upd.later': 'Later',
    'upd.upToDate': "You're up to date",
    'upd.upToDateDetail': '{name} {version} is the latest version.',
    'upd.downloading': 'Downloading update',
    'upd.downloadingDetail': "Version {version} is downloading in the background. You'll be asked to restart when it's ready.",
    'upd.error': "Couldn't check for updates",
    'upd.devOnly': 'Updates are only available in the installed app.',
  },

  pt: {
    'tab.loading': 'A carregar…',
    'tab.new': 'Novo separador',
    'tab.reopen': 'Reabrir separador fechado',
    'tab.close': 'Fechar separador',
    'tab.reload': 'Recarregar',
    'tab.duplicate': 'Duplicar',
    'tab.closeOthers': 'Fechar outros separadores',
    'tab.closeRight': 'Fechar separadores à direita',
    'tab.next': 'Separador seguinte',
    'tab.previous': 'Separador anterior',

    'menu.file': '&Ficheiro',
    'menu.changeInstance': 'Mudar de instância…',
    'menu.autoStart': 'Iniciar com o Windows',
    'menu.signOut': 'Terminar sessão e limpar dados…',
    'menu.quit': 'Sair',
    'menu.edit': '&Editar',
    'menu.undo': 'Anular',
    'menu.redo': 'Refazer',
    'menu.cut': 'Cortar',
    'menu.copy': 'Copiar',
    'menu.paste': 'Colar',
    'menu.selectAll': 'Selecionar tudo',
    'menu.find': 'Localizar…',
    'menu.view': '&Ver',
    'menu.reload': 'Recarregar',
    'menu.forceReload': 'Forçar recarregamento',
    'menu.devtools': 'Ferramentas de programador',
    'menu.actualSize': 'Tamanho real',
    'menu.zoomIn': 'Ampliar',
    'menu.zoomOut': 'Reduzir',
    'menu.fullscreen': 'Ecrã inteiro',
    'menu.go': '&Ir',
    'menu.back': 'Retroceder',
    'menu.forward': 'Avançar',
    'menu.home': 'Início',
    'menu.help': '&Ajuda',
    'menu.language': 'Idioma',
    'menu.languageAuto': 'Automático (sistema)',
    'menu.about': 'Acerca do {name}',

    'ctx.openLinkTab': 'Abrir ligação num novo separador',
    'ctx.openLinkBrowser': 'Abrir ligação no navegador',
    'ctx.copyLink': 'Copiar endereço da ligação',

    'dlg.cancel': 'Cancelar',
    'dlg.signOut.button': 'Terminar sessão',
    'dlg.signOut.message': 'Terminar sessão e limpar os dados guardados?',
    'dlg.signOut.detail': 'Isto fecha todos os separadores e remove os cookies e os dados em cache desta aplicação. Terá de iniciar sessão novamente.',
    'dlg.about.detail': 'Versão {version}\nElectron {electron}\n\nLigado a: {url}',
    'dlg.about.notSet': '(não definido)',
    'dlg.language.message': 'Reiniciar agora para mudar o idioma?',
    'dlg.language.detail': 'Os separadores abertos serão restaurados.',
    'dlg.language.restart': 'Reiniciar',
    'dlg.language.later': 'Mais tarde',
    'dlg.hang.message': 'A página não responde',
    'dlg.hang.detail': '“{title}” não está a responder. Pode aguardar ou recarregar a página.',
    'dlg.hang.wait': 'Aguardar',
    'dlg.hang.reload': 'Recarregar',

    'err.notAllowed': 'Não permitido.',
    'err.generic': 'Ocorreu um problema. Tente novamente.',
    'err.enterAddress': 'Introduza o endereço do seu EntreCloud ERP.',
    'err.invalidAddress': 'Isto não parece ser um endereço web válido.',
    'err.httpStatus': 'O servidor respondeu com HTTP {status}. Este é um site EntreCloud ERP?',
    'err.notErpnext': 'O servidor respondeu, mas não parece ser um site EntreCloud ERP.',
    'err.timeout': 'O servidor demorou demasiado a responder.',
    'err.unreachable': 'Não foi possível contactar {origin}. Verifique o endereço e a ligação à Internet.',
    'err.docClosed': 'O documento já não está aberto.',
    'err.badRange': '"{part}" não é um intervalo de páginas válido.',
    'err.enterPages': 'Indique as páginas a imprimir, ex.: 1-3, 5',
    'err.rangeMissing': 'Essas páginas não existem neste documento.',
    'err.printFailed': 'A impressão falhou.',

    'setup.subtitle': 'Ligue-se ao seu espaço de trabalho EntreCloud ERP',
    'setup.label': 'Endereço da instância',
    'setup.placeholder': 'suaempresa.exemplo.com',
    'setup.hint': 'O endereço que usa para abrir o EntreCloud ERP no navegador.',
    'setup.connect': 'Ligar',
    'setup.connecting': 'A ligar…',

    'offline.docTitle': 'Sem ligação ao servidor',
    'offline.title': 'Não foi possível contactar o servidor EntreCloud ERP',
    'offline.body': 'Verifique a ligação à Internet. Tentaremos novamente assim que voltar a estar online.',
    'offline.changeInstance': 'Mudar de instância',
    'offline.retry': 'Tentar novamente',
    'crashed.docTitle': 'A página deixou de funcionar',
    'crashed.title': 'Esta página deixou de funcionar',
    'crashed.body': 'Ocorreu um problema ao mostrar esta página. Recarregue para continuar. As alterações não guardadas nesta página podem ter-se perdido.',
    'crashed.reload': 'Recarregar',

    'splash.loading': 'A carregar o EntreCloud ERP…',
    'splash.slow': 'Ainda a carregar… a ligação parece lenta.',

    'shell.back': 'Retroceder (Alt+Seta esquerda)',
    'shell.forward': 'Avançar (Alt+Seta direita)',
    'shell.reload': 'Recarregar (Ctrl+R)',
    'shell.stop': 'Parar',
    'shell.home': 'Início (Alt+Home)',
    'shell.newTab': 'Novo separador (Ctrl+T)',
    'shell.closeTab': 'Fechar separador (Ctrl+W)',

    'find.placeholder': 'Localizar na página',
    'find.previous': 'Anterior (Shift+Enter)',
    'find.next': 'Seguinte (Enter)',
    'find.close': 'Fechar (Esc)',

    'print.title': 'Imprimir',
    'print.preparing': 'A preparar a pré-visualização…',
    'print.noPreview': 'Sem pré-visualização',
    'print.couldNotPrepare': 'Não foi possível preparar a pré-visualização.',
    'print.destination': 'Destino',
    'print.savePdf': 'Guardar como PDF',
    'print.pages': 'Páginas',
    'print.all': 'Todas',
    'print.custom': 'Personalizado',
    'print.rangesPlaceholder': 'ex.: 1-5, 8',
    'print.copies': 'Cópias',
    'print.layout': 'Orientação',
    'print.portrait': 'Vertical',
    'print.landscape': 'Horizontal',
    'print.color': 'Cor',
    'print.colorColor': 'Cores',
    'print.colorBw': 'Preto e branco',
    'print.system': 'Imprimir com a caixa de diálogo do sistema…',
    'print.print': 'Imprimir',
    'print.save': 'Guardar',
    'print.printing': 'A imprimir…',
    'print.saving': 'A guardar…',
    'print.onePage': '1 página',
    'print.nPages': '{n} páginas',

    'menu.checkUpdates': 'Procurar atualizações…',
    'upd.ok': 'OK',
    'upd.readyMessage': 'Atualização pronta',
    'upd.readyDetail': 'A versão {version} foi transferida. Reiniciar agora para a instalar? Os separadores abertos serão restaurados.\n\nSe escolher Mais tarde, será instalada quando fechar a aplicação.',
    'upd.restart': 'Reiniciar agora',
    'upd.later': 'Mais tarde',
    'upd.upToDate': 'Tem a versão mais recente',
    'upd.upToDateDetail': 'O {name} {version} é a versão mais recente.',
    'upd.downloading': 'A transferir atualização',
    'upd.downloadingDetail': 'A versão {version} está a ser transferida em segundo plano. Será avisado para reiniciar quando estiver pronta.',
    'upd.error': 'Não foi possível procurar atualizações',
    'upd.devOnly': 'As atualizações só estão disponíveis na aplicação instalada.',
  },
};

const SUPPORTED = Object.keys(STRINGS);
let current = null;

/** 'auto' | 'en' | 'pt' as chosen in the Help > Language menu. */
function preference() {
  const p = config.get('language');
  return SUPPORTED.includes(p) ? p : 'auto';
}

function language() {
  if (current) return current;
  const pref = preference();
  if (pref !== 'auto') return (current = pref);
  // The user's first Windows display language decides (pt-PT, pt-MZ, pt-BR… -> Portuguese).
  const first = String((app.getPreferredSystemLanguages() || [])[0] || app.getLocale() || '').toLowerCase();
  return (current = first.startsWith('pt') ? 'pt' : 'en');
}

function t(key, vars) {
  let s = STRINGS[language()][key] ?? STRINGS.en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  return s;
}

/** Everything the local pages need, sent once at load. */
function bundle() {
  return { lang: language(), strings: { ...STRINGS.en, ...STRINGS[language()] } };
}

module.exports = { t, language, preference, bundle, SUPPORTED };
