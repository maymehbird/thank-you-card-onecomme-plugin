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

// デバッグ用: 受信コメント履歴（最新100件）
const debugComments: Array<Record<string, unknown>> = [];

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
        debugComments.push({
          receivedAt: new Date().toISOString(),
          ...comment,
        });
        // 最新100件のみ保持
        if (debugComments.length > 100) {
          debugComments.shift();
        }
      });
    } catch (error) {
      console.error("コメントの処理中にエラーが発生しました:", error);
    }
  },
  async request(req) {
    if (req.method === "GET") {
      // デバッグ用: 受信コメント一覧を返す
      return {
        code: 200,
        response: debugComments,
      };
    }

    return {
      code: 404,
      response: {},
    };
  },
};

export = plugin;
