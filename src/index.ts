type PluginMethod = "GET" | "POST" | "PUT" | "DELETE";

type PluginRequest = {
  url: string;
  method: PluginMethod;
  params: Record<string, string>;
  body?: string;
};

type PluginResponse = {
  code: number;
  response: Record<string, unknown> | unknown[];
};

type InitParams = {
  dir: string;
  filepath: string;
  store: unknown;
};

type CommentEvent = {
  comments?: Array<Record<string, unknown>>;
};

type NormalizedCommentKind =
  | "paid"
  | "membership"
  | "gift"
  | "comment"
  | "other";

type NormalizedComment = {
  eventId: string;
  receivedAt: string;
  service: string;
  liveKey: string;
  liveName: string;
  userId: string;
  name: string;
  screenName: string;
  nickname: string;
  hasGift: boolean;
  price: number | null;
  commentText: string;
  tier: string;
  month: string;
  kind: NormalizedCommentKind;
  labels: {
    paidLabel: string;
    membershipLabel: string;
    otherGiftLabel: string;
  };
  raw: Record<string, unknown>;
};

type OneCommePlugin = {
  name: string;
  uid: string;
  version: string;
  author: string;
  url?: string;
  permissions: string[];
  defaultState?: Record<string, unknown>;
  init(params: InitParams, initialData?: unknown): void;
  destroy?(): void;
  subscribe?(type: string, ...args: unknown[]): void;
  request(req: PluginRequest): Promise<PluginResponse>;
};

// デバッグ/集計用: 受信コメント履歴
const debugComments: Array<Record<string, unknown>> = [];
const normalizedComments: NormalizedComment[] = [];

function getRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseSubInfo(commentText: string): { tier: string; month: string } {
  const tierMatch = commentText.match(/subscribed at (Tier \d+)/i);
  const monthMatch = commentText.match(/They'?ve subscribed for (\d+\s*\w+)/i);
  return {
    tier: tierMatch ? tierMatch[1] : "",
    month: monthMatch ? monthMatch[1] : "",
  };
}

type ServiceLabels = {
  paidLabel: string;
  membershipLabel: string;
  otherGiftLabel: string;
};

type ServiceNormalizationInput = {
  hasGift: boolean;
  price: number | null;
  commentText: string;
};

type ServiceStrategy = {
  labels: ServiceLabels;
  resolveKind(input: ServiceNormalizationInput): NormalizedCommentKind;
};

const twitchStrategy: ServiceStrategy = {
  labels: {
    paidLabel: "ビッツ",
    membershipLabel: "サブスクライブ",
    otherGiftLabel: "その他のギフト",
  },
  resolveKind({ hasGift, price, commentText }) {
    if (hasGift && price !== null) {
      return "paid";
    }
    if (hasGift && /subscribed at/i.test(commentText)) {
      return "membership";
    }
    if (hasGift) {
      return "gift";
    }
    if (commentText) {
      return "comment";
    }
    return "other";
  },
};

const youtubeStrategy: ServiceStrategy = {
  labels: {
    paidLabel: "スパチャ",
    membershipLabel: "メンバーシップ",
    otherGiftLabel: "その他のギフト",
  },
  resolveKind({ hasGift, price, commentText }) {
    if (hasGift && price !== null) {
      return "paid";
    }
    if (hasGift && /subscribed at/i.test(commentText)) {
      return "membership";
    }
    if (hasGift) {
      return "gift";
    }
    if (commentText) {
      return "comment";
    }
    return "other";
  },
};

const defaultStrategy: ServiceStrategy = {
  labels: {
    paidLabel: "有料コメント",
    membershipLabel: "メンバー加入",
    otherGiftLabel: "その他のギフト",
  },
  resolveKind({ hasGift, price, commentText }) {
    if (hasGift && price !== null) {
      return "paid";
    }
    if (hasGift) {
      return "gift";
    }
    if (commentText) {
      return "comment";
    }
    return "other";
  },
};

const serviceStrategies: Record<string, ServiceStrategy> = {
  twitch: twitchStrategy,
  // youtube: youtubeStrategy, // TODO: 動作確認後に有効化
};

function getServiceStrategy(service: string): ServiceStrategy {
  return serviceStrategies[service] ?? defaultStrategy;
}

function normalizeComment(comment: Record<string, unknown>): NormalizedComment {
  const receivedAt = new Date().toISOString();
  const data = getRecord(comment.data);
  const service = asString(comment.service) || "unknown";
  const liveId = asString(data.liveId);
  const liveName = asString(comment.name) || "unknown-live";
  const liveKey = liveId || `name:${liveName}`;
  const eventId = asString(data.id) || `${receivedAt}:${asString(data.timestamp)}:${asString(data.userId)}`;
  const userId = asString(data.userId);
  const name = asString(data.name);
  const screenName = asString(data.screenName);
  const nickname = asString(data.nickname) || name;
  const hasGift = data.hasGift === true;
  const price = asNumber(data.price);
  const commentText = asString(data.comment);
  const { tier, month } = parseSubInfo(commentText);
  const strategy = getServiceStrategy(service);
  const labels = strategy.labels;
  const kind = strategy.resolveKind({ hasGift, price, commentText });

  return {
    eventId,
    receivedAt,
    service,
    liveKey,
    liveName,
    userId,
    name,
    screenName,
    nickname,
    hasGift,
    price,
    commentText,
    tier,
    month,
    kind,
    labels,
    raw: comment,
  };
}

const plugin: OneCommePlugin = {
  name: "サンクスカードわんコメプラグイン",
  uid: "com.onecomme.thank-you-card",
  version: "0.0.1",
  author: "maymehbird",
  url: "http://localhost:11180/plugins/com.onecomme.thank-you-card/index.html",
  permissions: ["comments"],
  defaultState: {
    count: 0,
  },
  init(_params, _initialData) {
    console.log("🔧 Plugin initialized:", plugin.name, "v" + plugin.version);
    console.log("📋 Permissions:", plugin.permissions);
  },
  destroy() {
    console.log("🛑 Plugin destroyed:", plugin.name);
  },
  subscribe(type, ...args) {
    if (type !== "comments") {
      return;
    }

    try {
      const payload = args[0] as CommentEvent | undefined;
      const comments = payload?.comments;

      if (!comments || comments.length === 0) {
        return;
      }

      console.info("コメントを受信しました:", comments);

      comments.forEach((comment) => {
        const rawComment = {
          receivedAt: new Date().toISOString(),
          ...comment,
        };
        debugComments.push(rawComment);
        normalizedComments.push(normalizeComment(rawComment));
      });
    } catch (error) {
      console.error("コメントの処理中にエラーが発生しました:", error);
    }
  },
  async request(req) {
    if (req.method === "GET") {
      // デバッグ/集計用: raw と normalized の両方を返す
      return {
        code: 200,
        response: {
          rawComments: debugComments,
          normalizedComments,
        },
      };
    }

    return {
      code: 404,
      response: {},
    };
  },
};

export = plugin;
