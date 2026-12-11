# آتلانتیس: آخرین مأموریت نجات (Meta Quest 2 & Android Offline APK)

## راهنمای ساخت فایل APK در GitHub

1. مطمئن شوید فایل ورک‌فلو دقیقاً در مسیر زیر داخل مخزن GitHub قرار دارد (نه در پوشه اصلی):
   `.github/workflows/build-apk.yml`
2. به تب **Actions** در مخزن GitHub خود بروید.
   - اگر با Push خودکار اجرا نشد، روی **Build Atlantis Quest 2 Offline APK** بزنید و دکمه **Run workflow** را کلیک کنید.
3. پس از پایان ساخت (حدود ۳ تا ۵ دقیقه)، پایین صفحه در بخش **Artifacts** فایل **`Atlantis-Rescue-Quest2-Offline-APK`** را دانلود کرده و فایل `app-debug.apk` داخل آن را روی هدست **Meta Quest 2** (از طریق SideQuest یا ADB) یا گوشی اندروید نصب کنید.
4. پس از نصب، بازی به‌صورت **کاملاً آفلاین، تمام‌صفحه و با صداهای فارسی** بدون نیاز به اینترنت یا اتصال به کامپیوتر اجرا می‌شود.
