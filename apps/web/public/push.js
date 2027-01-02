self.addEventListener("push",e=>e.waitUntil(self.registration.showNotification("Memory Vault",{body:e.data?.text()==="anniversary"?"Ezen a napon történt…":"Itt az ideje egy új emléknek.",icon:"/icon-192.png"})));
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.openWindow("/"))});
