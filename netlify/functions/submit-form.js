const admin = require('firebase-admin');
const fetch = require('node-fetch');

// 環境変数の読み込み
const { RECAPTCHA_SECRET_KEY, FIREBASE_SERVICE_ACCOUNT } = process.env;

// Firebase Admin SDK 初期化
try {
  if (admin.apps.length === 0) {
    if (!FIREBASE_SERVICE_ACCOUNT) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT environment variable is missing.');
    }
    const serviceAccount = JSON.parse(FIREBASE_SERVICE_ACCOUNT);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    console.log("Firebase Admin Initialized");
  }
} catch (e) {
  console.error('Firebase Admin Init Error:', e.message);
}

const db = admin.firestore();

exports.handler = async (event) => {
  // POSTメソッド以外は拒否
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ message: 'Method Not Allowed' }) };
  }

  try {
    const data = JSON.parse(event.body);
    const { recaptchaToken, signatureData, ...formData } = data;

    // 1. reCAPTCHA 検証
    if (!RECAPTCHA_SECRET_KEY) {
        console.error('RECAPTCHA_SECRET_KEY is not set.');
        throw new Error('Server configuration error.');
    }
    
    const verifyUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${RECAPTCHA_SECRET_KEY}&response=${recaptchaToken}`;
    const recaptchaResponse = await fetch(verifyUrl, { method: 'POST' });
    const recaptchaResult = await recaptchaResponse.json();

    if (!recaptchaResult.success) {
      console.error('reCAPTCHA failed:', recaptchaResult['error-codes']);
      return {
        statusCode: 400,
        body: JSON.stringify({ success: false, message: 'ロボット認証に失敗しました。もう一度お試しください。' })
      };
    }

    // 2. データベース保存
    // サーバー時刻を付与
    await db.collection('enrollment_answers').add({
      ...formData,
      signatureData: signatureData || null,
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
      userAgent: event.headers['user-agent'] || 'unknown',
      ip: event.headers['client-ip'] || 'unknown'
    });

    // 3. 成功レスポンス (JSON)
    return {
      statusCode: 200,
      body: JSON.stringify({ success: true, message: 'お申し込みを受け付けました。' })
    };

  } catch (error) {
    console.error('Server Handler Error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, message: 'サーバーエラーが発生しました。時間をおいて再送信してください。' })
    };
  }
};