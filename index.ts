import { defineChannelPluginEntry } from "openclaw/plugin-sdk/core";
import { zulipPlugin } from "./src/channel.js";
import { setZulipRuntime, getZulipRuntime } from "./src/runtime.js";
import { listEnabledZulipAccounts } from "./src/zulip/accounts.js";
import { monitorZulipProvider } from "./src/zulip/monitor.js";

export { zulipPlugin } from "./src/channel.js";
export { setZulipRuntime } from "./src/runtime.js";

export default defineChannelPluginEntry({
  id: "zulip",
  name: "Zulip",
  description: "Zulip channel plugin",
  plugin: zulipPlugin,
  registerCliMetadata(api) {
    api.registerCli(
      ({ program }) => {
        program.command("zulip").description("Zulip channel management");
      },
      {
        descriptors: [
          {
            name: "zulip",
            description: "Zulip channel management",
            hasSubcommands: false,
          },
        ],
      },
    );
  },
  registerFull(api) {
    setZulipRuntime(api.runtime);
    api.registerChannel({ plugin: zulipPlugin });
    api.registerService({
      id: "zulip-monitor",
      start: (ctx: { abortSignal?: AbortSignal }) => {
        // Delay monitor start so framework services (chat.history, models.list, webchat, etc.)
        // finish initializing before the Zulip monitor starts processing messages.
        // Do NOT await — return immediately so gateway startup can complete.
        setTimeout(() => {
          const core = getZulipRuntime();
          const cfg = core.config.loadConfig();
          const accounts = listEnabledZulipAccounts(cfg);
          for (const account of accounts) {
            monitorZulipProvider({
              accountId: account.accountId,
              abortSignal: ctx?.abortSignal,
            }).catch((err) => {
              core.error?.(
                `[zulip-monitor] account ${account.accountId} failed: ${String(err)}`,
              );
            });
          }
        }, 60000);
      },
    });
  },
});
