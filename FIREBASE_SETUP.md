# Firebase Setup Guide — Mahdieh Planner Push Notifications

## چرا Firebase؟
وقتی اپ کاملاً بسته است (نه فقط پس‌زمینه مرورگر)، تنها راه دریافت نوتیفیکیشن استفاده از **Firebase Cloud Messaging (FCM)** است. این سرویس رایگان است.

---

## مرحله ۱ — ساخت پروژه Firebase

1. به [console.firebase.google.com](https://console.firebase.google.com) بروید
2. روی **Add project** کلیک کنید
3. نام پروژه: `mahdieh-planner`
4. Google Analytics: اختیاری (می‌توانید غیرفعال کنید)
5. روی **Create project** کلیک کنید

---

## مرحله ۲ — اضافه کردن Web App

1. در داشبورد Firebase، آیکون **</>** (Web) را کلیک کنید
2. نام: `Mahdieh Planner PWA`
3. تیک **Firebase Hosting** را بزنید (اختیاری)
4. روی **Register app** کلیک کنید
5. کد `firebaseConfig` را کپی کنید (مثل زیر):

```js
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "mahdieh-planner.firebaseapp.com",
  projectId: "mahdieh-planner",
  storageBucket: "mahdieh-planner.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

---

## مرحله ۳ — فعال کردن Cloud Messaging

1. در پروژه Firebase → **Project Settings** → تب **Cloud Messaging**
2. اسکرول کنید تا **Web Push certificates**
3. روی **Generate key pair** کلیک کنید
4. کلید عمومی (VAPID Key) را کپی کنید

---

## مرحله ۴ — ویرایش فایل‌های پلنر

### الف) فایل `index.html`
قبل از `</body>` این کد را اضافه کنید:

```html
<script type="module">
  import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.0.0/firebase-app.js';
  import { getMessaging, getToken, onMessage } from 'https://www.gstatic.com/firebasejs/10.0.0/firebase-messaging.js';

  const firebaseConfig = {
    // اطلاعات پروژه خود را اینجا وارد کنید
    apiKey: "YOUR_API_KEY",
    projectId: "YOUR_PROJECT_ID",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
  };

  const app = initializeApp(firebaseConfig);
  const messaging = getMessaging(app);

  const VAPID_KEY = "YOUR_VAPID_KEY_HERE";

  async function setupFCM() {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return;

    const token = await getToken(messaging, { vapidKey: VAPID_KEY });
    console.log('FCM Token:', token);
    // این توکن را ذخیره کنید — برای ارسال نوتیف از سرور نیاز است
    localStorage.setItem('mp_fcm_token', token);
  }

  setupFCM();

  onMessage(messaging, (payload) => {
    console.log('Foreground message:', payload);
    new Notification(payload.notification.title, {
      body: payload.notification.body,
      icon: './icons/icon-192x192.png'
    });
  });
</script>
```

### ب) ایجاد فایل `firebase-messaging-sw.js` (کنار index.html)

```js
importScripts('https://www.gstatic.com/firebasejs/10.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.0.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "YOUR_API_KEY",
  projectId: "YOUR_PROJECT_ID",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  self.registration.showNotification(payload.notification.title, {
    body: payload.notification.body,
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [300, 150, 300]
  });
});
```

---

## مرحله ۵ — ارسال نوتیف اذان از سرور

برای ارسال خودکار اذان، می‌توانید از **Firebase Cloud Functions** یا **GitHub Actions** استفاده کنید.

### با GitHub Actions (رایگان):
فایل `.github/workflows/adhan.yml` بسازید:

```yaml
name: Prayer Time Notifications
on:
  schedule:
    # هر روز در ساعت‌های تقریبی اذان (UTC)
    - cron: '30 1 * * *'   # اذان صبح ~۵:۰۰ تهران
    - cron: '0 9 * * *'    # اذان ظهر ~۱۲:۳۰ تهران
    - cron: '30 14 * * *'  # اذان مغرب ~۱۷:۵۰ تهران

jobs:
  notify:
    runs-on: ubuntu-latest
    steps:
      - name: Send FCM
        run: |
          curl -X POST https://fcm.googleapis.com/fcm/send \
            -H "Authorization: key=${{ secrets.FCM_SERVER_KEY }}" \
            -H "Content-Type: application/json" \
            -d '{
              "to": "${{ secrets.FCM_TOKEN }}",
              "notification": {
                "title": "🕌 اذان",
                "body": "وقت نماز رسید"
              }
            }'
```

---

## خلاصه فایل‌های موردنیاز

| فایل | توضیح |
|------|-------|
| `index.html` | اضافه کردن Firebase SDK |
| `firebase-messaging-sw.js` | هندل نوتیف پس‌زمینه |
| `.github/workflows/adhan.yml` | ارسال خودکار اذان |

---

## نکته مهم
پلنر بدون Firebase هم کاملاً کار می‌کند. فقط نوتیف‌های اذان وقتی اپ بسته است کار نمی‌کنند. وقتی اپ باز باشد، اعلان‌ها کاملاً فعال هستند.
