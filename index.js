const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers
} = require("@whiskeysockets/baileys");

const pino = require("pino");
const qrcode = require("qrcode-terminal");
const fs = require("fs");

// =====================================
// SETTINGS
// =====================================

const PREFIX = ".";
const startTime = Date.now();

let AUTO_REACT = true;
let AUTO_REPLY = true;

let ANTI_LINK = false;
let WELCOME = false;
let GOODBYE = false;

const WARNINGS = {};

// CUSTOM REACTIONS
const REACT_EMOJIS = [
  "🐉",
  "⚡"
];

// =====================================
// START BOT
// =====================================

async function startBot() {

  // AUTH
  const { state, saveCreds } =
    await useMultiFileAuthState("auth_info");

  // VERSION
  const { version } =
    await fetchLatestBaileysVersion();

  // SOCKET
  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    browser: Browsers.windows("Chrome"),
    printQRInTerminal: false,
    syncFullHistory: false,
    markOnlineOnConnect: true
  });

  // =====================================
  // SAVE CREDS
  // =====================================

  sock.ev.on("creds.update", saveCreds);

  // =====================================
  // CONNECTION
  // =====================================

  sock.ev.on("connection.update", async ({
    connection,
    lastDisconnect,
    qr
  }) => {

    // QR CODE
    if (qr) {

      console.clear();

      console.log("📌 SCAN QR CODE:\n");

      qrcode.generate(qr, {
        small: true
      });
    }

    // CONNECTED
    if (connection === "open") {

      console.clear();

      console.log("✅ LORDS BOT CONNECTED");
      console.log("🤖 BOT ONLINE\n");

      await sock.sendMessage(
        sock.user.id,
        {
          text:
            "✅ LORDS BOT CONNECTED SUCCESSFULLY"
        }
      );
    }

    // DISCONNECTED
    if (connection === "close") {

      console.log("❌ CONNECTION CLOSED");

      const shouldReconnect =
        lastDisconnect?.error?.output?.statusCode
        !== DisconnectReason.loggedOut;

      if (shouldReconnect) {
        startBot();
      }
    }
  });

  // =====================================
  // RUNTIME
  // =====================================

  function runtime() {

    const ms =
      Date.now() - startTime;

    const sec =
      Math.floor(ms / 1000) % 60;

    const min =
      Math.floor(ms / 60000) % 60;

    const hr =
      Math.floor(ms / 3600000) % 24;

    const day =
      Math.floor(ms / 86400000);

    return `${day}d ${hr}h ${min}m ${sec}s`;
  }

  // =====================================
  // WELCOME & GOODBYE
  // =====================================

  sock.ev.on(
    "group-participants.update",
    async (data) => {

      const groupId = data.id;

      // WELCOME
      if (
        data.action === "add" &&
        WELCOME
      ) {

        for (const user of data.participants) {

          await sock.sendMessage(groupId, {
            text:
`👋 Welcome @${user.split("@")[0]}

🐉 Welcome to the group!`,
            mentions: [user]
          });
        }
      }

      // GOODBYE
      if (
        data.action === "remove" &&
        GOODBYE
      ) {

        for (const user of data.participants) {

          await sock.sendMessage(groupId, {
            text:
`😢 Goodbye @${user.split("@")[0]}

⚡ Left the group.`,
            mentions: [user]
          });
        }
      }
    }
  );

  // =====================================
  // MESSAGE EVENT
  // =====================================

  sock.ev.on("messages.upsert",
    async ({ messages }) => {

    try {

      const msg = messages[0];

      if (!msg?.message) return;

      const from =
        msg.key.remoteJid;

      if (!from) return;

      // =================================
      // GET TEXT
      // =================================

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        msg.message.videoMessage?.caption ||
        "";

      if (!text) return;

      console.log("📩", text);

      // =================================
      // AUTO REACT
      // =================================

      if (
        AUTO_REACT &&
        !text.startsWith(PREFIX)
      ) {

        const emoji =
          REACT_EMOJIS[
            Math.floor(
              Math.random() *
              REACT_EMOJIS.length
            )
          ];

        await sock.sendMessage(from, {
          react: {
            text: emoji,
            key: msg.key
          }
        });
      }

      // =================================
      // AUTO REPLY
      // =================================

      if (
        AUTO_REPLY &&
        !text.startsWith(PREFIX)
      ) {

        const lower =
          text.toLowerCase();

        if (lower.includes("hello")) {

          await sock.sendMessage(from, {
            text: "Hello 👋"
          });
        }

        if (lower.includes("bot")) {

          await sock.sendMessage(from, {
            text:
              "🤖 LORDS BOT ACTIVE"
          });
        }
      }

      // =================================
      // ANTILINK
      // =================================

      if (
        ANTI_LINK &&
        from.endsWith("@g.us") &&
        text.includes("https://chat.whatsapp.com/")
      ) {

        await sock.sendMessage(from, {
          delete: msg.key
        });

        await sock.sendMessage(from, {
          text:
            "🚫 Group links are not allowed"
        });

        return;
      }

      // =================================
      // COMMAND CHECK
      // =================================

      if (!text.startsWith(PREFIX))
        return;

      const args =
        text.slice(1)
        .trim()
        .split(/ +/);

      const cmd =
        args.shift()
        .toLowerCase();

      // =================================
      // REPLY FUNCTION
      // =================================

      const reply = async (text) => {

        await sock.sendMessage(
          from,
          {
            text
          },
          {
            quoted: msg
          }
        );
      };

      // =================================
      // COMMANDS
      // =================================

      switch (cmd) {

        // =================================
        // MENU
        // =================================

        case "menu":

          const menu = `
╔════════════════════╗
║      🤖 LORDS BOT
╠════════════════════╣
║        MAIN
║ .menu
║ .ping
║ .runtime
║ .alive
║ .owner
║ .device
║ .hi
║ .audio
║ .time
║ .date
║ .say
║ .joke
║ .quote
╠════════════════════╣
║       GROUP
║ .groupinfo
║ .tagall
║ .lock
║ .unlock
║ .promote
║ .demote
║ .kick
║ .mute
║ .unmute
║ .warn
║ .warnings
╠════════════════════╣
║      SECURITY
║ .antilink on/off
║ .delete
║ .welcome on/off
║ .goodbye on/off
╠════════════════════╣
║      SETTINGS
║ .settings
║ .autoreact on/off
║ .autoreply on/off
╠════════════════════╣
║        TEST
║ .spamtest number
╚════════════════════╝
`;

          await sock.sendMessage(
            from,
            {
              image:
                fs.readFileSync("./me.png"),
              caption: menu
            },
            {
              quoted: msg
            }
          );

          break;

        // =================================
        // PING
        // =================================

        case "ping":

          const speed =
            Math.floor(
              Math.random() * 100
            );

          await reply(
            `🏓 Pong ${speed}ms`
          );

          break;

        // =================================
        // RUNTIME
        // =================================

        case "runtime":

          await reply(
            `⏱️ Runtime: ${runtime()}`
          );

          break;

        // =================================
        // ALIVE
        // =================================

        case "alive":

          await reply(
            `✅ Bot Active\n⏱️ ${runtime()}`
          );

          break;

        // =================================
        // OWNER
        // =================================

        case "owner":

          await reply(
            "👑 Developer: LORDS"
          );

          break;

        // =================================
        // DEVICE
        // =================================

        case "device":

          await reply(
`🤖 DEVICE INFO

Bot Number:
${sock.user.id}

Status:
Connected ✅`
          );

          break;

        // =================================
        // HI
        // =================================

        case "hi":

          await reply(
            "Hello 👋"
          );

          break;

        // =================================
        // AUDIO
        // =================================

        case "audio":

          if (
            fs.existsSync("./audio.mp3")
          ) {

            await sock.sendMessage(
              from,
              {
                audio:
                  fs.readFileSync("./audio.mp3"),
                mimetype: "audio/mp4",
                ptt: true
              },
              {
                quoted: msg
              }
            );

          } else {

            await reply(
              "❌ audio.mp3 not found"
            );
          }

          break;

        // =================================
        // TIME
        // =================================

        case "time":

          await reply(
            `🕒 ${new Date().toLocaleTimeString()}`
          );

          break;

        // =================================
        // DATE
        // =================================

        case "date":

          await reply(
            `📅 ${new Date().toDateString()}`
          );

          break;

        // =================================
        // SAY
        // =================================

        case "say":

          if (!args.length) {

            await reply(
              "Example:\n.say hello"
            );

          } else {

            await reply(
              args.join(" ")
            );
          }

          break;

        // =================================
        // JOKE
        // =================================

        case "joke":

          const jokes = [
            "Bots never sleep 🤖",
            "WiFi fears me ⚡",
            "Why did the bot laugh 😂"
          ];

          await reply(
            jokes[
              Math.floor(
                Math.random() *
                jokes.length
              )
            ]
          );

          break;

        // =================================
        // QUOTE
        // =================================

        case "quote":

          const quotes = [
            "Never give up 🔥",
            "Stay focused ⚡",
            "Success takes time 👑"
          ];

          await reply(
            quotes[
              Math.floor(
                Math.random() *
                quotes.length
              )
            ]
          );

          break;

        // =================================
        // GROUP INFO
        // =================================

        case "groupinfo":

          if (!from.endsWith("@g.us")) {
            await reply("❌ Group only");
            break;
          }

          const metadata =
            await sock.groupMetadata(from);

          await reply(
`📛 Name: ${metadata.subject}
👥 Members: ${metadata.participants.length}`
          );

          break;

        // =================================
        // TAGALL
        // =================================

        case "tagall":

          if (!from.endsWith("@g.us")) {
            await reply("❌ Group only");
            break;
          }

          const group =
            await sock.groupMetadata(from);

          let textTag =
            "📢 TAGGING MEMBERS\n\n";

          let mentions = [];

          for (const member of group.participants) {

            mentions.push(member.id);

            textTag +=
              `@${member.id.split("@")[0]}\n`;
          }

          await sock.sendMessage(from, {
            text: textTag,
            mentions
          });

          break;

        // =================================
        // LOCK
        // =================================

        case "lock":

        case "mute":

          if (!from.endsWith("@g.us")) {
            await reply("❌ Group only");
            break;
          }

          await sock.groupSettingUpdate(
            from,
            "announcement"
          );

          await reply(
            "🔒 Group locked"
          );

          break;

        // =================================
        // UNLOCK
        // =================================

        case "unlock":

        case "unmute":

          if (!from.endsWith("@g.us")) {
            await reply("❌ Group only");
            break;
          }

          await sock.groupSettingUpdate(
            from,
            "not_announcement"
          );

          await reply(
            "🔓 Group unlocked"
          );

          break;

        // =================================
        // PROMOTE
        // =================================

        case "promote":

          if (!from.endsWith("@g.us")) {
            await reply("❌ Group only");
            break;
          }

          if (
            !msg.message.extendedTextMessage
            ?.contextInfo?.participant
          ) {
            await reply(
              "❌ Reply to member"
            );
            break;
          }

          const promoteUser =
            msg.message.extendedTextMessage
            .contextInfo.participant;

          await sock.groupParticipantsUpdate(
            from,
            [promoteUser],
            "promote"
          );

          await reply(
            "✅ Member promoted"
          );

          break;

        // =================================
        // DEMOTE
        // =================================

        case "demote":

          if (!from.endsWith("@g.us")) {
            await reply("❌ Group only");
            break;
          }

          if (
            !msg.message.extendedTextMessage
            ?.contextInfo?.participant
          ) {
            await reply(
              "❌ Reply to member"
            );
            break;
          }

          const demoteUser =
            msg.message.extendedTextMessage
            .contextInfo.participant;

          await sock.groupParticipantsUpdate(
            from,
            [demoteUser],
            "demote"
          );

          await reply(
            "✅ Member demoted"
          );

          break;

        // =================================
        // KICK
        // =================================

        case "kick":

          if (!from.endsWith("@g.us")) {
            await reply("❌ Group only");
            break;
          }

          if (
            !msg.message.extendedTextMessage
            ?.contextInfo?.participant
          ) {
            await reply(
              "❌ Reply to member"
            );
            break;
          }

          const kickUser =
            msg.message.extendedTextMessage
            .contextInfo.participant;

          await sock.groupParticipantsUpdate(
            from,
            [kickUser],
            "remove"
          );

          await reply(
            "✅ Member removed"
          );

          break;

        // =================================
        // WARN
        // =================================

        case "warn":

          if (
            !msg.message.extendedTextMessage
            ?.contextInfo?.participant
          ) {
            await reply(
              "❌ Reply to member"
            );
            break;
          }

          const warnUser =
            msg.message.extendedTextMessage
            .contextInfo.participant;

          if (!WARNINGS[warnUser]) {
            WARNINGS[warnUser] = 0;
          }

          WARNINGS[warnUser]++;

          await reply(
            `⚠️ Warning Added\nTotal: ${WARNINGS[warnUser]}`
          );

          break;

        // =================================
        // WARNINGS
        // =================================

        case "warnings":

          if (
            !msg.message.extendedTextMessage
            ?.contextInfo?.participant
          ) {
            await reply(
              "❌ Reply to member"
            );
            break;
          }

          const warnedUser =
            msg.message.extendedTextMessage
            .contextInfo.participant;

          const totalWarnings =
            WARNINGS[warnedUser] || 0;

          await reply(
            `⚠️ Total Warnings: ${totalWarnings}`
          );

          break;

        // =================================
        // ANTILINK
        // =================================

        case "antilink":

          if (args[0] === "on") {

            ANTI_LINK = true;

            await reply(
              "✅ AntiLink Enabled"
            );

          } else if (args[0] === "off") {

            ANTI_LINK = false;

            await reply(
              "❌ AntiLink Disabled"
            );
          }

          break;

        // =================================
        // DELETE
        // =================================

        case "delete":

          if (
            !msg.message.extendedTextMessage
            ?.contextInfo?.stanzaId
          ) {
            await reply(
              "❌ Reply to bot message"
            );
            break;
          }

          await sock.sendMessage(from, {
            delete: {
              remoteJid: from,
              fromMe: true,
              id:
                msg.message.extendedTextMessage
                .contextInfo.stanzaId,
              participant: sock.user.id
            }
          });

          break;

        // =================================
        // WELCOME
        // =================================

        case "welcome":

          if (args[0] === "on") {

            WELCOME = true;

            await reply(
              "✅ Welcome Enabled"
            );

          } else if (args[0] === "off") {

            WELCOME = false;

            await reply(
              "❌ Welcome Disabled"
            );
          }

          break;

        // =================================
        // GOODBYE
        // =================================

        case "goodbye":

          if (args[0] === "on") {

            GOODBYE = true;

            await reply(
              "✅ Goodbye Enabled"
            );

          } else if (args[0] === "off") {

            GOODBYE = false;

            await reply(
              "❌ Goodbye Disabled"
            );
          }

          break;

        // =================================
        // SETTINGS
        // =================================

        case "settings":

          await reply(
`⚙️ SETTINGS

Auto React: ${AUTO_REACT}
Auto Reply: ${AUTO_REPLY}
AntiLink: ${ANTI_LINK}
Welcome: ${WELCOME}
Goodbye: ${GOODBYE}`
          );

          break;

        // =================================
        // AUTO REACT
        // =================================

        case "autoreact":

          if (args[0] === "on") {

            AUTO_REACT = true;

            await reply(
              "✅ Auto React Enabled"
            );

          } else if (args[0] === "off") {

            AUTO_REACT = false;

            await reply(
              "❌ Auto React Disabled"
            );
          }

          break;

        // =================================
        // AUTO REPLY
        // =================================

        case "autoreply":

          if (args[0] === "on") {

            AUTO_REPLY = true;

            await reply(
              "✅ Auto Reply Enabled"
            );

          } else if (args[0] === "off") {

            AUTO_REPLY = false;

            await reply(
              "❌ Auto Reply Disabled"
            );
          }

          break;

        // =================================
        // SAFE TEST
        // =================================

        case "spamtest":

          const number =
            args[0];

          if (!number) {

            await reply(
              "Example:\n.spamtest 2348012345678"
            );

            break;
          }

          const jid =
            number.replace(/[^0-9]/g, "") +
            "@s.whatsapp.net";

          await reply(
            "✅ Starting safe test..."
          );

          for (let i = 1; i <= 5; i++) {

            await sock.sendMessage(
              jid,
              {
                text:
                  `🧪 Test Message ${i}`
              }
            );

            await new Promise(resolve =>
              setTimeout(resolve, 1500)
            );
          }

          await reply(
            "✅ Test completed"
          );

          break;

        // =================================
        // DEFAULT
        // =================================

        default:

          await reply(
            "❌ Unknown command"
          );
      }

    } catch (err) {

      console.log(
        "❌ ERROR:",
        err
      );
    }
  });
}

const express = require('express')
const app = express()

app.get('/', (req, res) => {
  res.send('Bot is running')
})

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})

// =====================================
// START BOT
// =====================================

startBot();