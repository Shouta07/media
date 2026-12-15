// 公開してよい設定だけを書く。秘密の値（チャネルシークレットなど）はここに書かない。
// LIFF_ID が空のときは、LINE につながない試しの形で動く。
window.MEETI_CONFIG = {
  LIFF_ID: "2013160888-peFSgBxy",
  // Apps Script をウェブアプリとして公開した URL（setup.md の手順 5）
  ENDPOINT: "https://script.google.com/macros/s/AKfycbzvtoJatP-OJRBdy_4XEav_Y3mDKgBwCxM8fvO9NSxNT43D7uQ809eHyCo9Xs7zEmI9Mg/exec",
  // 同意の説明の版。説明を変えたら上げる。台帳に残る
  CONSENT_VERSION: "2026-12-14c-draft",
  // この版より前の同意だけを聞き直す。同意は初回の一度きりにし、言い回しを直しただけでは上げない。
  // 使い道が増えるとき（ほかの会員に見せる、社外に渡すなど）だけ、そのときの CONSENT_VERSION に上げる
  CONSENT_ASK_FROM: "2026-12",
};
