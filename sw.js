// Service worker mínimo: só permite instalar o app na tela de início.
// Não guarda nada em cache, então toda atualização do index.html aparece na hora.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
