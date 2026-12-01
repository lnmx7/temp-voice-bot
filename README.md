# Temp Voice Bot — Join to Create Voice Channels

> A Discord bot that creates a private voice channel for each member the moment they join the creator channel, moves them in automatically with the same category and permissions, and deletes it when it empties. Owners control it with /voice: rename, set a user limit, lock and unlock, and claim the room when the owner leaves.

[🌐 Live page / صفحة المشروع](https://ahmadds.qzz.io/w/temp-voice-bot) · [⬇️ Download / تحميل](https://ahmadds.qzz.io/files/tempvoice_bot.zip)

**Version:** 1.0.0  
**Language:** JavaScript  
`Discord` `Bot` `JavaScript` `Node.js` `Voice` `Join to Create` `discord.js` `Dark Studio`

## 🚀 Setup
1. Download the project and extract it, then install Node.js (18 or newer) on your PC, or make sure it's on your hosting
2. Create a bot in the Discord Developer Portal
3. Invite it to your server with the `bot` and `applications.commands` scopes plus View Channel, Connect, Manage Channels and Move Members
4. Set the token in `DISCORD_TOKEN`
5. Open a terminal in the project folder, then install the packages with the {{Install packages command}}
6. Start it with the {{Run command}}
7. Create a voice channel (e.g. «➕ Join to create») and set it with `/tempvoice` (Manage Server permission)
8. Anyone who joins that channel gets a private room and controls it with `/voice name`, `/voice limit`, `/voice lock`, `/voice unlock` and `/voice claim`

```bash
# Install packages command
npm install
# Run command
node index.js
```

## 🚀 طريقة التشغيل
1. نزّل المشروع وفك الضغط عنه، وثبّت Node.js (الإصدار 18 أو أحدث) على جهازك أو تأكد إنه مثبت على الاستضافة
2. أنشئ بوتًا من Discord Developer Portal
3. ادعُ البوت للسيرفر بصلاحيتي `bot` و`applications.commands` مع صلاحيات View Channel وConnect وManage Channels وMove Members
4. أضف التوكن إلى `DISCORD_TOKEN`
5. افتح الـ cmd داخل مجلد المشروع، ثم نزّل الحزم عن طريق {{أمر تثبيت الحزم}}
6. شغّل المشروع عن طريق {{أمر التشغيل}}
7. أنشئ روم صوتي (مثلاً «➕ اضغط لإنشاء روم») وحدده بأمر `/tempvoice` (صلاحية Manage Server)
8. أي عضو يدخل ذاك الروم ينشأ له روم خاص، ويتحكم فيه بـ `/voice name` و`/voice limit` و`/voice lock` و`/voice unlock` و`/voice claim`

## 📝 بالعربي

**بوت رومات صوتية مؤقتة**

بوت ديسكورد ينشئ لكل عضو روم صوتي خاص فور دخوله روم الإنشاء، وينقله له تلقائياً بنفس الكاتيجوري وصلاحياتها، ويحذفه لما يفضى. صاحب الروم يتحكم فيه بأوامر /voice: تغيير الاسم، تحديد عدد الأعضاء، القفل والفتح، وتملّك الروم إذا صاحبه طلع.

---
Made with ❤️ — more projects at https://ahmadds.qzz.io

📦 [All versions / كل الإصدارات](https://github.com/lnmx7/temp-voice-bot/releases)
