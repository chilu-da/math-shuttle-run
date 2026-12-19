# 計算シャトルラン
リンク: https://chilu-da.github.io/math-shuttle-run/

- ローカル起動：`npm start` → http://localhost:8000/
- UIを修正したら：`npm ci` → `npm run build`。GitHub Pages用に `web/game.js` と `web/base.css` もコミットします。
- テスト：`npm test` ／ 出題検証：`npm run test:stress`

画面は React、Tailwind CSS 4、shadcn/ui（New York v4レジストリ）で構成しています。shadcn/uiのコンポーネントとライセンスは `web/ui/shadcn/`、プレイのルールと出題は `src/` にあります。
