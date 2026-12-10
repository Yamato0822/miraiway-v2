# Path editorial preview

このフォルダーは静的な日本語プレビューです。リポジトリのルートで次を実行し、ブラウザーで `http://localhost:3000/preview/path-editorial/` を開きます。

```sh
python3 -m http.server 3000 --directory public
```

### 演出

初期拠点はLANKA。代替地球が選択拠点を正面に向け、約2.1秒の表示後、スクロール操作を待たずに自動遷移を始めます。拠点変更ではすぐに航路表示とコピーを更新し、カメラが向き直るための約0.62秒を取ります。タブやシーンが非表示の間は時間計測と描画を休止します。

最初の0.85秒（進捗0〜0.30）では同じ頂点を球面から三色リボンへ展開。続く2.5秒（0.30〜0.75）では波の振幅と奥行きを減らし、画角を広げて戻しながら直線へ収束します。最後の0.72秒（0.75〜1）はFVのルート線と粒子線を重ね、公式SVGからサンプリングしたスウッシュへ粒子を集めます。最後にSVG原本を表示し、星に一度光を重ねます。高度と距離は演出上の指定値で、計測値ではありません。

### Meridian本素材の接続

1. 本素材を同フォルダーから読み込めるモジュールにします。ビルドを伴う本体に移植する場合は、同じ契約を `src/lib/meridianBridge.ts` で実装できます。
2. `preview.js` の `mountMeridian(()=>import('./particleScene.js'))` のimport先を交換します。`meridianBridge.js` はFV、進捗、障害時の着地を所有します。`#scene` 内の `.brand-lock` と `.hero-line` はホスト所有です。本素材のDOMは子レイヤーへマウントしてください。
3. 下の契約で `mount` をexportします。カメラ、地球、軌道文字、素材側のピッカーと字幕はアダプターの責務です。現在の代替地球や字幕を置換するときは重複描画を避け、ホスト所有のロゴ、テレメトリーとFV見出しを保持します。

```ts
type Office = 'lanka' | 'japan';

interface MeridianOptions {
  container: HTMLElement;
  destination: Office;
  signal: AbortSignal;
  onDestinationChange(office: Office): void;
  onTransitionProgress(progress: number): void;
  onComplete(office: Office): void;
  onUnavailable(): void;
}
interface MeridianScene {
  setDestination(office: Office): void;
  dispose(): void;
}
export declare function mount(options: MeridianOptions): Promise<MeridianScene>;
```

素材側のピッカーはonDestinationChange、ホスト側の拠点トグルはsetDestinationを使います。遷移開始時に0、直線収束時に0.75、着地時に1を通知し、最後にonCompleteを一度呼びます。disposeでフレーム、イベント、GPUリソースを解放してください。ロード失敗、初期化の5秒タイムアウト、WebGL非対応、コンテキスト喪失、動きを減らす設定は静止FVへ着地し、onComplete('lanka')を通知します。

### 確認箇所

- 無操作で自動着地すること。冒頭、リボン、直線、ロゴの各段階で見出しとテレメトリーが読めること。
- JAPANからLANKAへ切り替え、回転・コピー・バッジ・光パルス・問い合わせの拠点が追従すること。
- バックグラウンドから復帰して遷移が続くこと。WebGL無効時と動きを減らす設定で静止FVと本文を操作できること。
- `land-points.bin` はNatural Earthのパブリックドメイン陸地データを固定長の経緯度に変換したもの。2個の符号付き16ビット整数をリトルエンディアン順に並べ、各値を度の100倍で格納しています。`brand.svg` は提供された原本です。
