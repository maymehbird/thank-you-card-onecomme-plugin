# Backend 仕様書

`src/index.ts` — OneComme プラグイン本体（Node.js / CommonJS）

---

## 概要

OneComme のプラグインシステムに登録され、コメントイベントを受信・正規化・保持する。  
HTTP API 経由でフロントエンドへデータを提供する。

---

## プラグイン情報

| 項目 | 値 |
|---|---|
| name | サンクスカードわんコメプラグイン |
| uid | `com.onecomme.thank-you-card` |
| version | 0.0.1 |
| permissions | `["comments"]` |
| url | `http://localhost:11180/plugins/com.onecomme.thank-you-card/index.html` |

---

## プラグインライフサイクル

### `init(params, initialData)`
- プラグイン有効化時に OneComme から呼ばれる
- 現在はログ出力のみ

### `destroy()`
- プラグイン無効化時に OneComme から呼ばれる
- 現在はログ出力のみ

### `subscribe(type, ...args)`
- コメント受信時に OneComme から `type = "comments"` で呼ばれる
- `args[0].comments` に受信コメント配列が入る
- 各コメントを `rawComments` と `normalizedComments` に追記する
- `type !== "comments"` の場合は無視

### `request(req)`
- フロントエンドからの HTTP リクエストを処理する
- `GET` → `{ rawComments, normalizedComments }` を返す
- それ以外 → `{ code: 404, response: {} }` を返す

---

## データ構造

### `NormalizedComment`

コメントを正規化した共通フォーマット。

| フィールド | 型 | 説明 |
|---|---|---|
| `eventId` | string | コメント固有ID（`data.id` または生成キー） |
| `receivedAt` | string | 受信日時（ISO 8601） |
| `service` | string | サービス名（`twitch` / `youtube` / `unknown`） |
| `liveKey` | string | ライブ識別キー（`data.liveId` または `name:{liveName}`） |
| `liveName` | string | ライブ名（OneComme の配信枠名） |
| `userId` | string | ユーザーID |
| `name` | string | ユーザー名 |
| `screenName` | string | スクリーンネーム |
| `nickname` | string | ニックネーム（なければ `name`） |
| `hasGift` | boolean | ギフト付きコメントかどうか |
| `price` | number \| null | 金額またはビッツ数（なければ null） |
| `commentText` | string | コメント本文 |
| `tier` | string | メンバーシップ階層（`kind === "membership"` のときのみ意味を持つ） |
| `month` | string | メンバーシップ月数（`kind === "membership"` のときのみ意味を持つ） |
| `kind` | `NormalizedCommentKind` | イベント種別 |
| `labels` | `ServiceLabels` | 表示語彙（サービスごとに異なる） |
| `raw` | object | 元の生データ |

### `NormalizedCommentKind`

| 値 | 意味 |
|---|---|
| `paid` | 有料コメント（ビッツ・スパチャなど） |
| `membership` | メンバーシップ加入・サブスクライブ |
| `gift` | その他のギフトイベント |
| `comment` | 通常コメント |
| `other` | 未分類（未知サービス含む） |

### `ServiceLabels`

表示テキストの語彙定義。サービスごとに異なる。

| フィールド | 説明 |
|---|---|
| `paidLabel` | 有料コメントの呼び名（例: ビッツ / スパチャ） |
| `paidAmountLabel` | 合計金額列のヘッダー（例: 合計ビッツ / 合計金額） |
| `membershipLabel` | メンバーシップの呼び名（例: サブスクライブ / メンバーシップ） |
| `membershipTierLabel` | 階層列のヘッダー（例: ティア / プラン） |
| `membershipMonthLabel` | 継続月列のヘッダー（例: サブスクライブ月 / メンバーシップ月） |
| `otherGiftLabel` | その他ギフトセクションの見出し |

---

## 正規化の設計: 2フェーズ構造

`normalizeComment()` 内の処理は以下の2フェーズに分かれており、境界を明確に保つことが設計上の原則となっている。

### フェーズ1: わんコメのフォーマット準拠

わんコメが渡してくる `data.*` フィールドをそのまま取り出すフェーズ。  
サービス固有の知識は不要で、フォーマット変換のみを行う。

対象フィールド: `service`, `liveId`, `liveName`, `liveKey`, `eventId`, `userId`, `name`, `screenName`, `nickname`, `hasGift`, `price`, `commentText`

### フェーズ2: サービス独自処理（ストラテジー）

サービスの差分知識を持つストラテジーが、共通フォーマットへの意味付けを行うフェーズ。

対象: `kind`（イベント解釈）、`tier`・`month`（メンバーシップ情報抽出）、`labels`（表示語彙）

**フェーズ境界の考え方:**
- `hasGift` / `price` はわんコメが付与する属性 → フェーズ1
- `kind` はそのサービスで「何が起きたか」の解釈 → フェーズ2

---

## ストラテジーパターン

`ServiceStrategy` インターフェースに基づき、サービスごとの判定ロジックと表示語彙を分離している。

```
ServiceStrategy
├── labels: ServiceLabels
├── resolveKind(input): NormalizedCommentKind
└── parseMembershipInfo(commentText): { tier, month }
```

### 登録済みストラテジー

| サービス | ストラテジー | 状態 |
|---|---|---|
| `twitch` | `twitchStrategy` | 有効 |
| `youtube` | `youtubeStrategy` | 無効（TODO: 動作確認後に有効化） |
| その他 | `defaultStrategy` | フォールバック |

### ストラテジー追加手順

`serviceStrategies` に新しいサービス名とストラテジーオブジェクトを追加するだけでよい。

```typescript
const serviceStrategies: Record<string, ServiceStrategy> = {
  twitch: twitchStrategy,
  // youtube: youtubeStrategy,
  niconicoStrategy, // 追加例
};
```

### 各ストラテジーの `resolveKind` 判定ロジック

#### `twitchStrategy` / `youtubeStrategy`

| 条件 | kind |
|---|---|
| `hasGift` かつ `price !== null` | `paid` |
| `hasGift` かつ コメントに `subscribed at` | `membership` |
| `hasGift` | `gift` |
| コメントテキストあり | `comment` |
| それ以外 | `other` |

#### `defaultStrategy`（未知サービス）

| 条件 | kind |
|---|---|
| `hasGift` かつ `price !== null` | `paid` |
| `hasGift` | `gift` |
| コメントテキストあり | `comment` |
| それ以外 | `other` |

> `membership` 判定なし。未知サービスのメンバーシップは `gift` として扱われる。

---

### `parseMembershipInfo(commentText)`

メンバーシップ情報（`tier`・`month`）をコメント本文から抽出するメソッド。  
**`kind === "membership"` のときのみ呼ばれる。**  
サービスごとに実装が異なる。

| ストラテジー | 実装 |
|---|---|
| `twitchStrategy` | Twitch 英語コメント本文を正規表現で解析 |
| `youtubeStrategy` | 常に空返し（TODO: 動作確認後に実装） |
| `defaultStrategy` | 常に空返し |

**Twitch の抽出パターン**

| 項目 | 正規表現 | 例 |
|---|---|---|
| tier | `subscribed at (Tier \d+)` | `Tier 1` |
| month | `They've subscribed for (\d+ \w+)` | `6 months` |

> Twitch 英語コメント準拠。他言語では取得できない場合がある。

---

## フィールドの有効条件

`NormalizedComment` の各フィールドは `kind` によって意味を持つ条件が異なる。

| フィールド | 意味を持つ `kind` | それ以外の場合 |
|---|---|---|
| `price` | `paid` | `null`（存在しない場合） |
| `tier` | `membership` | 空文字 |
| `month` | `membership` | 空文字 |

> フォーマットはフラット構造を維持している（JSON 転送・plain JS フロントとの相性のため）。  
> `kind` を確認してから対応フィールドを参照するのがコントラクト。

---

## API

### `GET /api/plugins/com.onecomme.thank-you-card`

受信済みコメントを全件返す。

**レスポンス**

```json
{
  "code": 200,
  "response": {
    "rawComments": [...],
    "normalizedComments": [...]
  }
}
```

---

## `tier` / `month` の抽出

`strategy.parseMembershipInfo(commentText)` でサービスごとに処理する。  
現在 Twitch のみ抽出が実装されており、その他サービスは空文字列を返す。

詳細は「ストラテジーパターン」セクションの `parseMembershipInfo` を参照。
