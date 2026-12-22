// 公開してよい設定だけを書く。秘密の値（チャネルシークレットなど）はここに書かない。
// LIFF_ID が空のときは、LINE につながない試しの形で動く。
// ENDPOINT が空のときは、LINE の中で開けるが、登録は台帳に送らない（試しの扱いで終わる）。
window.JINZAI_CONFIG = {
  LIFF_ID: "2013160888-AmwtCeEL",
  // 受け口（Apps Script）をウェブアプリとして公開した URL。公開したら入れる（README.md の手順 4）
  ENDPOINT: "",
  // 同意の説明の版。説明を変えたら上げる。公開の前に、2人と弁護士の確認を受けて版を決める
  CONSENT_VERSION: "2026-12-22-draft",
};
