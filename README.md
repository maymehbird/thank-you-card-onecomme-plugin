# サンクスカードわんコメプラグイン

わんコメ向けの「サンクスカード」プラグイン用リポジトリです。  
TypeScript で実装し、`bun build` で配布用の `plugin.js` を生成する構成にしています。

## 構成

```text
src/            プラグイン本体の TypeScript
static/         設定画面などの静的ファイル
scripts/        ビルドスクリプト
dist/           ビルド生成物
```

## 必要環境

- Bun 1.3 以上
- わんコメ

## セットアップ

```bash
bun install
```

## 開発

変更を監視しながらビルドします。

```bash
bun run dev
```

## ビルド

配布用ファイルを `dist/thank-you-card-onecomme-plugin/` に出力します。

```bash
bun run build
```

出力される主なファイル:

- `dist/thank-you-card-onecomme-plugin/plugin.js`
- `dist/thank-you-card-onecomme-plugin/index.html`

## VS Code からデプロイ

Windows では VS Code のタスクから、わんコメのプラグインフォルダへそのまま配置できます。

1. VS Code でこのフォルダを開きます。
2. `Tasks: Run Task` を実行します。
3. `deploy to onecomme plugins` を選びます。

このタスクは `bun run build` を実行した後、`dist/thank-you-card-onecomme-plugin/` を `%APPDATA%\\onecomme\\plugins\\thank-you-card-onecomme-plugin` にコピーします。

## インストール方法

### リリースから取得

1. [Releases](../../releases) ページから最新版の `thank-you-card-onecomme-plugin.zip` をダウンロードします。
2. zipファイルを解凍します。
3. 解凍したフォルダをわんコメのプラグインフォルダ（`%APPDATA%\onecomme\plugins\`）に配置します。
4. わんコメでプラグインを有効化します。

### ローカルビルド

1. `bun run build` を実行します。
2. `dist/thank-you-card-onecomme-plugin/` をわんコメのプラグインフォルダへ配置します。
3. わんコメでプラグインを有効化します。

## 使用方法

1. わんコメを起動します。
2. プラグイン設定から [サンクスカードわんコメプラグイン](http://localhost:11180/plugins/com.onecomme.thank-you-card/index.html) を開きます。
3. プラグインを開いた時点のコメントが集計されます。
4. **追加のコメントも集計に含めたい場合は、ブラウザをリロードしてください。**
5. **⚠️ 注意**: わんコメを終了するとコメント集計ができなくなります。配信終了前に必ずプラグインでコメント集計を完了させてください。

## メモ

- わんコメのプラグインは CommonJS 形式の JavaScript で出力する必要があります。
- このリポジトリでは `src/index.ts` から `plugin.js` を生成しています。

## License

MIT
