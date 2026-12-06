import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { Client, Events, MessageFlags, PermissionFlagsBits, PermissionsBitField } from "discord.js";

test("a failed result reply leaves the bot able to handle another sweep", async (t) => {
  const login = t.mock.method(Client.prototype, "login", async () => "test-token");
  process.env.DISCORD_TOKEN = "test-token";
  await import("../src/index.ts");
  const client = login.mock.calls[0].this;

  let deletions = 0;
  let followUps = 0;
  let followUpFlags;
  let nextReply;
  const channel = {
    name: "old-channel",
    delete: async () => {
      deletions++;
    },
  };
  const interaction = {
    id: "10",
    commandName: "channelsweep",
    isChatInputCommand: () => true,
    user: { id: "11" },
    guildId: "12",
    channelId: "13",
    member: { permissions: new PermissionsBitField(PermissionFlagsBits.Administrator) },
    guild: {
      id: "12",
      channels: { cache: new Map([["13", channel]]) },
    },
    options: { getSubcommand: () => "channels", getString: () => "<#13>" },
    deferReply: async () => {},
    editReply: async () => {
      throw new Error("Unknown Message");
    },
    followUp: async ({ flags }) => {
      followUps++;
      followUpFlags = flags;
      throw new Error("Unknown Message");
    },
  };

  client.emit(Events.InteractionCreate, interaction);
  await setImmediate();

  client.emit(Events.InteractionCreate, {
    ...interaction,
    id: "14",
    options: { ...interaction.options, getString: () => "" },
    editReply: async ({ content }) => {
      nextReply = content;
    },
  });
  await setImmediate();

  assert.equal(deletions, 1);
  assert.equal(followUps, 1);
  assert.equal(followUpFlags, MessageFlags.Ephemeral);
  assert.match(nextReply, /No valid channel mentions/);
});
