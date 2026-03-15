/**
 * 企业微信公共工具函数
 */

import { DEFAULT_ACCOUNT_ID } from "openclaw/plugin-sdk";
import type { OpenClawConfig } from "openclaw/plugin-sdk";
import { CHANNEL_ID } from "./const.js";

// ============================================================================
// 配置类型定义
// ============================================================================

/**
 * 企业微信群组配置
 */
export interface WeComGroupConfig {
  /** 群组内发送者白名单（仅列表中的成员消息会被处理） */
  allowFrom?: Array<string | number>;
}

/**
 * 企业微信单个账号配置
 */
export interface WeComAccountConfig {
  /** 账号 ID */
  id: string;
  /** 账号标签 */
  label?: string;
  /** Bot ID */
  botId: string;
  /** Secret */
  secret: string;
  /** 是否启用 */
  enabled?: boolean;
  /** WebSocket URL（可选，默认使用全局配置） */
  websocketUrl?: string;
  /** 是否发送"思考中"消息 */
  sendThinkingMessage?: boolean;
}

/**
 * 企业微信配置类型
 */
export interface WeComConfig {
  enabled?: boolean;
  websocketUrl?: string;
  
  // 单账号配置（向后兼容）
  botId?: string;
  secret?: string;
  
  // 多账号配置（新增）
  accounts?: WeComAccountConfig[];
  defaultAccount?: string;
  
  name?: string;
  allowFrom?: Array<string | number>;
  dmPolicy?: "open" | "allowlist" | "pairing" | "disabled";
  /** 群组访问策略："open" = 允许所有群组（默认），"allowlist" = 仅允许 groupAllowFrom 中的群组，"disabled" = 禁用群组消息 */
  groupPolicy?: "open" | "allowlist" | "disabled";
  /** 群组白名单（仅 groupPolicy="allowlist" 时生效） */
  groupAllowFrom?: Array<string | number>;
  /** 每个群组的详细配置（如群组内发送者白名单） */
  groups?: Record<string, WeComGroupConfig>;
  /** 是否发送"思考中"消息，默认为 true */
  sendThinkingMessage?: boolean;
  /** 额外允许访问的本地媒体路径白名单（支持 ~ 表示 home 目录），如 ["~/Downloads", "~/Documents"] */
  mediaLocalRoots?: string[];
}

export const DefaultWsUrl = "wss://openws.work.weixin.qq.com";

export interface ResolvedWeComAccount {
  accountId: string;
  name: string;
  enabled: boolean;
  websocketUrl: string;
  botId: string;
  secret: string;
  /** 是否发送"思考中"消息，默认为 true */
  sendThinkingMessage: boolean;
  config: WeComConfig;
}

/**
 * 解析所有企业微信账户配置（支持多账号）
 */
export function resolveWeComAccounts(cfg: OpenClawConfig): ResolvedWeComAccount[] {
  const wecomConfig = (cfg.channels?.[CHANNEL_ID] ?? {}) as WeComConfig;
  const globalWebsocketUrl = wecomConfig.websocketUrl || DefaultWsUrl;
  const globalSendThinking = wecomConfig.sendThinkingMessage ?? true;

  // 向后兼容：如果配置了 botId 和 secret，使用单账号模式
  if (wecomConfig.botId && wecomConfig.secret) {
    return [{
      accountId: DEFAULT_ACCOUNT_ID,
      name: wecomConfig.name ?? "企业微信",
      enabled: wecomConfig.enabled ?? true,
      websocketUrl: globalWebsocketUrl,
      botId: wecomConfig.botId,
      secret: wecomConfig.secret,
      sendThinkingMessage: globalSendThinking,
      config: wecomConfig,
    }];
  }

  // 多账号模式
  if (wecomConfig.accounts && Array.isArray(wecomConfig.accounts)) {
    return wecomConfig.accounts
      .filter(acc => acc.enabled !== false)
      .map(acc => ({
        accountId: acc.id,
        name: acc.label || acc.id,
        enabled: acc.enabled ?? true,
        websocketUrl: acc.websocketUrl || globalWebsocketUrl,
        botId: acc.botId,
        secret: acc.secret,
        sendThinkingMessage: acc.sendThinkingMessage ?? globalSendThinking,
        config: wecomConfig,
      }));
  }

  return [];
}

/**
 * 解析企业微信账户配置（单账号，向后兼容）
 */
export function resolveWeComAccount(cfg: OpenClawConfig): ResolvedWeComAccount {
  const accounts = resolveWeComAccounts(cfg);
  if (accounts.length === 0) {
    const wecomConfig = (cfg.channels?.[CHANNEL_ID] ?? {}) as WeComConfig;
    return {
      accountId: DEFAULT_ACCOUNT_ID,
      name: wecomConfig.name ?? "企业微信",
      enabled: wecomConfig.enabled ?? false,
      websocketUrl: wecomConfig.websocketUrl || DefaultWsUrl,
      botId: wecomConfig.botId ?? "",
      secret: wecomConfig.secret ?? "",
      sendThinkingMessage: wecomConfig.sendThinkingMessage ?? true,
      config: wecomConfig,
    };
  }
  
  // 返回默认账号或第一个账号
  const wecomConfig = (cfg.channels?.[CHANNEL_ID] ?? {}) as WeComConfig;
  const defaultAccountId = wecomConfig.defaultAccount || accounts[0].accountId;
  return accounts.find(acc => acc.accountId === defaultAccountId) || accounts[0];
}

/**
 * 设置企业微信账户配置
 */
export function setWeComAccount(
  cfg: OpenClawConfig,
  account: Partial<WeComConfig>,
): OpenClawConfig {
  const existing = (cfg.channels?.[CHANNEL_ID] ?? {}) as WeComConfig;
  const merged: WeComConfig = {
    enabled: account.enabled ?? existing?.enabled ?? true,
    botId: account.botId ?? existing?.botId ?? "",
    secret: account.secret ?? existing?.secret ?? "",
    allowFrom: account.allowFrom ?? existing?.allowFrom,
    dmPolicy: account.dmPolicy ?? existing?.dmPolicy,
    // 以下字段仅在已有配置值或显式传入时才写入，onboarding 时不主动生成
    ...(account.websocketUrl || existing?.websocketUrl
      ? { websocketUrl: account.websocketUrl ?? existing?.websocketUrl }
      : {}),
    ...(account.name || existing?.name
      ? { name: account.name ?? existing?.name }
      : {}),
    ...(account.sendThinkingMessage !== undefined || existing?.sendThinkingMessage !== undefined
      ? { sendThinkingMessage: account.sendThinkingMessage ?? existing?.sendThinkingMessage }
      : {}),
  };

  return {
    ...cfg,
    channels: {
      ...cfg.channels,
      [CHANNEL_ID]: merged,
    },
  };
}
