require('./env'); // يقرأ .env
const fs = require('fs');

/* حفظ مؤجّل وآمن: يجمّع الكتابات (مرة كل 3 ثواني كحد أقصى) بدل إعادة كتابة الملف كاملاً مع كل حدث، ويحفظ فوراً عند الإغلاق */
const saveLater = (() => {
  const timers = new Map(), pend = new Map();
  const flush = f => { const g = pend.get(f); if (!g) return; pend.delete(f); try { fs.writeFileSync(f + '.tmp', JSON.stringify(g())); fs.renameSync(f + '.tmp', f); } catch (e) { console.error('save failed:', e.message); } };
  process.on('exit', () => { for (const f of [...pend.keys()]) flush(f); });
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(0));
  return (f, get, ms = 3000) => { pend.set(f, get); if (!timers.has(f)) timers.set(f, setTimeout(() => { timers.delete(f); flush(f); }, ms).unref()); };
})();

const path = require('path');
const {
  Client, GatewayIntentBits, ChannelType, PermissionFlagsBits, SlashCommandBuilder, MessageFlags, Options
} = require('discord.js');

/* تقليل استهلاك الذاكرة: ما نخزّن إلا اللي يحتاجه البوت فعلاً */
const LEAN = {
  makeCache: Options.cacheWithLimits({ MessageManager: 0, GuildEmojiManager: 0, GuildStickerManager: 0, StageInstanceManager: 0, GuildScheduledEventManager: 0, GuildInviteManager: 0, GuildBanManager: 0, PresenceManager: 0, ReactionManager: 0, ReactionUserManager: 0 }),
  sweepers: { users: { interval: 3600, filter: () => u => u.id !== u.client.user?.id } },
};


const TOKEN = process.env.DISCORD_TOKEN;
if (!TOKEN) {
  console.error('❌ لازم تعيّن DISCORD_TOKEN');
  process.exit(1);
}

const client = new Client({ ...LEAN,
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
  // ديسكورد يحدد تغيير اسم الروم (مرتين كل 10 دقايق): نفشل بسرعة بدل ما الأمر يعلّق دقايق
  rest: { rejectOnRateLimit: (info) => info.timeToReset > 15000 },
});

// ---- تخزين الإعدادات والرومات المؤقتة في ملف JSON ----
// guilds[guildId] = { creator: channelId } — temps[channelId] = ownerId
const FILE = path.join(__dirname, 'tempvoice.json');
let db = { guilds: {}, temps: {} };
try { db = { ...db, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch {}
const save = () => saveLater(FILE, () => db);

const P = PermissionFlagsBits;
const OWNER_PERMS = [P.ManageChannels, P.MoveMembers, P.Connect, P.ViewChannel];
const creating = new Set(); // يمنع إنشاء روم مرتين لنفس العضو لو وصل الحدث مكرر

const commands = [
  new SlashCommandBuilder()
    .setName('tempvoice')
    .setDescription('تحديد روم "اضغط لإنشاء روم خاص" (للإدارة)')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((o) => o.setName('channel').setDescription('الروم الصوتي اللي أي عضو يدخله ينشأ له روم خاص')
      .addChannelTypes(ChannelType.GuildVoice).setRequired(true)),
  new SlashCommandBuilder()
    .setName('voice')
    .setDescription('التحكم بالروم الصوتي المؤقت الخاص بك')
    .setDMPermission(false)
    .addSubcommand((s) => s.setName('name').setDescription('تغيير اسم الروم')
      .addStringOption((o) => o.setName('name').setDescription('الاسم الجديد').setRequired(true).setMaxLength(90)))
    .addSubcommand((s) => s.setName('limit').setDescription('تحديد عدد الأعضاء (0 = بدون حد)')
      .addIntegerOption((o) => o.setName('count').setDescription('العدد').setRequired(true).setMinValue(0).setMaxValue(99)))
    .addSubcommand((s) => s.setName('lock').setDescription('قفل الروم: محد يقدر يدخله'))
    .addSubcommand((s) => s.setName('unlock').setDescription('فتح الروم للجميع'))
    .addSubcommand((s) => s.setName('claim').setDescription('تملّك الروم إذا صاحبه طلع منه')),
].map((c) => c.toJSON());

const registerFor = (guild) => guild.commands.set(commands).catch((e) => console.warn('فشل تسجيل الأوامر:', guild.id, e.message));

client.once('ready', async () => {
  for (const guild of client.guilds.cache.values()) await registerFor(guild);
  // تنظيف الرومات المؤقتة اللي بقت من قبل إعادة التشغيل
  for (const id of Object.keys(db.temps)) {
    const ch = await client.channels.fetch(id).catch(() => null);
    if (!ch) delete db.temps[id];
    else if (ch.members.size === 0) { await ch.delete('روم مؤقت فاضي').catch(() => {}); delete db.temps[id]; }
  }
  save();
  console.log(`✅ تم تسجيل الدخول: ${client.user.tag}`);
});
client.on('guildCreate', registerFor);

// ---- إنشاء الروم عند دخول روم الإنشاء، وحذفه لما يفضى ----
client.on('voiceStateUpdate', async (oldS, newS) => {
  try {
    // 1) حذف الروم المؤقت لو فضى
    if (oldS.channelId && oldS.channelId !== newS.channelId && db.temps[oldS.channelId] && oldS.channel && oldS.channel.members.size === 0) {
      delete db.temps[oldS.channelId]; save();
      await oldS.channel.delete('روم مؤقت فاضي').catch(() => {});
    }

    // 2) إنشاء روم جديد للعضو
    const member = newS.member;
    const creator = newS.channel;
    if (!member || !creator || member.user.bot) return;
    if (db.guilds[newS.guild.id]?.creator !== creator.id || creating.has(member.id)) return;
    creating.add(member.id);
    try {
      // ننسخ صلاحيات الكاتيجوري (لو فيه) ونضيف صلاحيات صاحب الروم
      const inherited = creator.parent
        ? [...creator.parent.permissionOverwrites.cache.values()].filter((o) => o.id !== member.id)
          .map((o) => ({ id: o.id, type: o.type, allow: o.allow, deny: o.deny }))
        : [];
      const ch = await newS.guild.channels.create({
        name: `🔊 ${member.displayName}`.slice(0, 100),
        type: ChannelType.GuildVoice,
        parent: creator.parentId,
        bitrate: creator.bitrate,
        permissionOverwrites: [...inherited, { id: member.id, allow: OWNER_PERMS }],
        reason: `روم مؤقت لـ ${member.user.username}`,
      });
      db.temps[ch.id] = member.id; save();
      await member.voice.setChannel(ch).catch(async () => { // العضو طلع قبل ما ننقله
        delete db.temps[ch.id]; save();
        await ch.delete('العضو غادر قبل النقل').catch(() => {});
      });
    } finally {
      creating.delete(member.id);
    }
  } catch (e) {
    console.error('voiceStateUpdate:', e.message);
  }
});

// لو أحد حذف الروم المؤقت يدوياً
client.on('channelDelete', (ch) => { if (db.temps[ch.id]) { delete db.temps[ch.id]; save(); } });

// ---- الأوامر ----
function ownCtx(i, needOwner) {
  const ch = i.member.voice?.channel;
  if (!ch || !db.temps[ch.id]) return { err: '❌ لازم تكون داخل روم صوتي مؤقت أنشأه البوت.' };
  if (needOwner && db.temps[ch.id] !== i.user.id) return { err: `❌ هذا الروم يملكه <@${db.temps[ch.id]}>. إذا طلع منه تقدر تستخدم /voice claim` };
  return { ch };
}

client.on('interactionCreate', async (i) => {
  if (!i.isChatInputCommand() || !i.guild) return;
  const hidden = MessageFlags.Ephemeral;

  if (i.commandName === 'tempvoice') {
    const ch = i.options.getChannel('channel');
    const me = i.guild.members.me;
    const miss = [[P.ManageChannels, 'Manage Channels'], [P.MoveMembers, 'Move Members']].filter(([p]) => !me.permissions.has(p)).map(([, n]) => n);
    db.guilds[i.guildId] = { creator: ch.id }; save();
    return i.reply({
      content: `✅ أي عضو يدخل ${ch} ينشأ له روم خاص.${miss.length ? `\n⚠️ ينقص البوت صلاحيات: ${miss.join('، ')}` : ''}`,
      flags: hidden,
    });
  }

  if (i.commandName !== 'voice') return;
  const sub = i.options.getSubcommand();

  if (sub === 'claim') {
    const { ch, err } = ownCtx(i, false);
    if (err) return i.reply({ content: err, flags: hidden });
    const owner = db.temps[ch.id];
    if (owner === i.user.id) return i.reply({ content: 'أنت صاحب الروم أصلاً.', flags: hidden });
    if (ch.members.has(owner)) return i.reply({ content: '❌ صاحب الروم لسا موجود فيه.', flags: hidden });
    db.temps[ch.id] = i.user.id; save();
    await ch.permissionOverwrites.delete(owner).catch(() => {});
    await ch.permissionOverwrites.edit(i.user.id, { ManageChannels: true, MoveMembers: true, Connect: true, ViewChannel: true }).catch(() => {});
    return i.reply({ content: `👑 صرت صاحب ${ch}`, flags: hidden });
  }

  const { ch, err } = ownCtx(i, true);
  if (err) return i.reply({ content: err, flags: hidden });

  try {
    if (sub === 'name') {
      const name = i.options.getString('name').replace(/[\r\n]+/g, ' ').trim();
      if (!name) return i.reply({ content: '❌ اكتب اسم.', flags: hidden });
      await ch.setName(name.slice(0, 100));
      return i.reply({ content: `✏️ صار اسم الروم: ${name}`, flags: hidden });
    }
    if (sub === 'limit') {
      const n = i.options.getInteger('count');
      await ch.setUserLimit(n);
      return i.reply({ content: n ? `👥 الحد الأقصى: ${n}` : '👥 تم إلغاء الحد', flags: hidden });
    }
    if (sub === 'lock' || sub === 'unlock') {
      await ch.permissionOverwrites.edit(i.guild.roles.everyone, { Connect: sub === 'lock' ? false : null });
      return i.reply({ content: sub === 'lock' ? '🔒 تم قفل الروم' : '🔓 تم فتح الروم', flags: hidden });
    }
  } catch (e) {
    const limited = e.name === 'RateLimitError' || /rate/i.test(e.message);
    return i.reply({ content: limited ? '⏳ ديسكورد يحدد تغيير الاسم (مرتين كل 10 دقايق). جرّب بعد شوي.' : '❌ ما قدرت أنفّذ الأمر، تأكد من صلاحيات البوت.', flags: hidden }).catch(() => {});
  }
});

process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e));
client.login(TOKEN);
