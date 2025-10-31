// --- 必要な部品を読み込む ---
const admin = require('firebase-admin');
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');

// --- Netlifyの「秘密の鍵」を読み込む ---
const { RECAPTCHA_SECRET_KEY, FIREBASE_SERVICE_ACCOUNT } = process.env;

// --- Firebaseの初期化 ---
try {
  const serviceAccount = JSON.parse(FIREBASE_SERVICE_ACCOUNT);
  if (admin.apps.length === 0) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  }
} catch (e) {
  console.error('Firebase Admin Init Error:', e.message);
}
const db = admin.firestore();


// --- メインのサーバー処理 ---
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ message: 'Method Not Allowed' }) };
  }

  try {
    const data = JSON.parse(event.body);
    const { recaptchaToken, signatureData, ...formData } = data; // reCAPTCHAと署名を分離

    // 1. reCAPTCHAの検証
    if (!RECAPTCHA_SECRET_KEY) throw new Error('RECAPTCHA_SECRET_KEY is not set.');
    
    const recaptchaResponse = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `secret=${RECAPTCHA_SECRET_KEY}&response=${recaptchaToken}`
    });
    const recaptchaResult = await recaptchaResponse.json();

    if (!recaptchaResult.success) {
      console.error('reCAPTCHA verification failed:', recaptchaResult['error-codes']);
      return {
        statusCode: 403,
        body: JSON.stringify({ success: false, message: 'reCAPTCHA認証に失敗しました。' })
      };
    }

    // 2. ★★★ ここにサーバー側での詳細なデータ検証を追加可能 ★★★
    // (例: 週回数と時間割のコマ数が一致しているか？ 中高生のペアは正しいか？)
    // 今回は reCAPTCHA 通過 = OK とします。

    // 3. 全ての検証OK！ データベースに回答を保存
    // 署名データ(Base64)は非常に大きいため、別途保存するか、このまま保存するか検討が必要
    // ここでは一緒に保存します。
    await db.collection('enrollment_answers').add({
      ...formData, // 氏名、学年、住所、コース、科目、時間割など
      signatureData: signatureData || null, // 署名データ
      submittedAt: admin.firestore.FieldValue.serverTimestamp() // サーバー時刻
    });

    // 4. 成功したので、完了ページのHTMLを読み込む
    // (退会フォームと同様のロジック)
    const completionPath = path.resolve(__dirname, '..', '..', 'completion.html');
    let htmlContent;
    try {
         htmlContent = fs.readFileSync(completionPath, 'utf8');
    } catch (readErr) {
         console.warn('completion.html not found, sending default success message.');
         // completion.html が（まだ）ない場合でも成功を返す
         return {
              statusCode: 200,
              body: JSON.stringify({ success: true, message: "Submission successful, but completion page missing." })
         };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ success: true, htmlContent: htmlContent })
    };

  } catch (error) {
    console.error('Server Error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, message: `サーバーエラーが発生しました: ${error.message}` })
    };
  }
};