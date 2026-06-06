# Frontend 仕様書

`static/index.html` — プラグイン UI（ブラウザ）

---

## 概要

OneComme プラグインの管理画面として動作する。  
ページロード時に backend API からコメントを取得し、ライブごとに集計してテーブル表示する。

URL: `http://localhost:11180/plugins/com.onecomme.thank-you-card/index.html`

---

## 依存ライブラリ

| ライブラリ | 用途 |
|---|---|
| jQuery 3.7.1 | DataTables の依存 |
| DataTables 1.13.6 | テーブルのソート・検索 |

---

## 画面構成

```
[集計結果]
  - サマリー（ライブ数 / ユニークコメントユーザー総数）
  - ローディング表示 + プログレスバー
  - ライブごとのセクション
    - 有料コメントしたユーザー一覧（paidUsers）
    - メンバーシップしたユーザー一覧（membershipUsers）
    - その他のギフト（giftUsers）
    - コメントしたユーザー一覧（commentUsers）

[デバッグ: 受信コメント]
  - クリアボタン
  - 生コメント JSON テキストエリア
```

---

## データ取得

### タイミング
- **ページロード時に1回のみ** `fetchComments()` を呼ぶ
- ポーリングなし。最新データを見たい場合はページをリロードする

### エンドポイント
```
GET http://localhost:11180/api/plugins/com.onecomme.thank-you-card
```

### レスポンス処理
- `response.normalizedComments` が存在すればそれを優先して集計する
- なければ `response.rawComments`（後方互換）を使う
- `response` が配列の場合も後方互換で処理する

---

## 集計データ構造

### `liveGroups`

ライブ単位の集計データ。`liveKey` をキーとするオブジェクト。

```js
liveGroups[liveKey] = {
  liveName: string,
  labels: ServiceLabels,
  paidUsers:       { [userId]: { name, screenName, nickname, totalPrice } },
  membershipUsers: { [userId]: { name, screenName, nickname, tier, month } },
  giftUsers:       { [userId]: { name, screenName, nickname, comment } },
  commentUsers:    { [userId]: { name, screenName, nickname } },
}
```

### `labels`（`ServiceLabels`）

backend から受け取ったサービス別表示語彙。ライブグループ単位で保持する。  
コメントに含まれる `labels` で上書き更新される。

| フィールド | デフォルト値 |
|---|---|
| `paidLabel` | ビッツ |
| `paidAmountLabel` | 合計ビッツ |
| `membershipLabel` | サブスクライブ |
| `membershipTierLabel` | ティア |
| `membershipMonthLabel` | サブスクライブ月 |
| `otherGiftLabel` | その他のギフト |

---

## 集計ロジック（`aggregateComment`）

`normalizedComments` を優先して処理する。各コメントの `kind` に基づいて分類する。

| kind | 分類先 | 備考 |
|---|---|---|
| `paid` / `bits` | `paidUsers` | `totalPrice` に `price` を加算 |
| `membership` / `subscription` | `membershipUsers` | `tier`・`month` は backend 正規化済みの値を使用 |
| `gift` / `other` | `giftUsers` | コメント本文をそのまま格納 |
| `comment` | `commentUsers` のみ | ギフトなし通常コメント |
| 未分類（kind が空） | 後方互換フォールバック処理 | raw コメントの場合 |

> すべてのコメントは `kind` に関わらず `commentUsers` にも追記される。

### 重複処理防止
- `processedCommentKeys`（Set）で処理済みコメントを管理する
- `comment.eventId`、なければ `data.id`、なければ `receivedAt:timestamp:userId` の複合キー

### ニックネーム解決
- `nicknameCache`（オブジェクト）でキャッシュ
- `GET http://localhost:11180/api/users/{userId}` で取得
- 失敗時は `name` をフォールバックとして使用

---

## テーブル描画（`renderLiveTables`）

ライブ単位でセクションを生成し `#lists` に追加する。  
各テーブルは DataTables で初期化される。

### 列構成

#### 有料コメントテーブル
`No.` / `ニックネーム` / `ユーザー名` / `ユーザーID` / `{paidAmountLabel}`

#### メンバーシップテーブル
`No.` / `ニックネーム` / `ユーザー名` / `ユーザーID` / `{membershipTierLabel}` / `{membershipMonthLabel}`

#### その他のギフトテーブル
`No.` / `ニックネーム` / `ユーザー名` / `ユーザーID` / `コメント`

#### コメントユーザーテーブル
`No.` / `ニックネーム` / `ユーザー名` / `ユーザーID`

### 列コピー機能
各列ヘッダーにコピーアイコンがあり、クリックすると列全体をクリップボードにコピーする。

---

## クリアボタン

以下をリセットする。
- デバッグテキストエリア
- `liveGroups`
- `nicknameCache`
- `processedCommentKeys`

> backend 側のデータはリセットされない。ページリロードすると同じデータが再取得される。

---

## デバッグテキストエリア

- `rawComments` を JSON 形式で表示する
- `normalizedComments` は表示しない（生データをデバッグ用途に使用）
