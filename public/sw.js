self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'Cloud Klepto';
  const options = {
    body: data.body || '',
    icon: 'https://media.base44.com/images/public/69fd2f0b3d58629de5a79454/4d59c0609_generated_image.png',
    badge: 'https://media.base44.com/images/public/69fd2f0b3d58629de5a79454/4d59c0609_generated_image.png',
    tag: data.tag || 'cloudklepto',
    data: { url: data.url || '/' },
    requireInteraction: data.requireInteraction || false,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(clients.openWindow(url));
});
