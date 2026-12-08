// 載入 Express 網頁伺服器模組
const express = require('express');
// 載入 Node.js 內建 http 模組以搭配 Socket.io
const http = require('http');
// 載入 Node.js 內建 path 模組處理資料夾路徑
const path = require('path');
// 載入 Socket.io Server 類別
const { Server } = require('socket.io');

// 建立 Express 應用程式實例
const app = express();
// 使用 Express 建立 HTTP 伺服器
const server = http.createServer(app);

// 從環境變數讀取監聽埠號，若未設定則預設為 3000
const PORT = Number(process.env.PORT) || 3000;
// 從環境變數讀取教師重設密碼，預設為 'teacher123'
const TEACHER_KEY = process.env.TEACHER_KEY || 'teacher123';
// 從環境變數讀取允許的跨網域來源（例如 GitHub Pages 網址），預設允許所有來源
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || '*';

// 依 ALLOW_ORIGIN 設定解析 cors origin 規則（支援單一網址、逗號分隔多網址或 '*'）
const corsOrigin =
  ALLOW_ORIGIN === '*'
    ? '*'
    : ALLOW_ORIGIN.split(',')
        .map((s) => s.trim())
        .filter(Boolean);

// 設定 Express 的跨網域中介層，讓外部前端也能請求伺服器資源
app.use((req, res, next) => {
  // 若允許全部來源則回傳 '*'，否則比對請求來源是否在允許清單中
  const reqOrigin = req.headers.origin;
  // 決定 Access-Control-Allow-Origin 值
  const allowedValue =
    ALLOW_ORIGIN === '*'
      ? '*'
      : reqOrigin && corsOrigin.includes(reqOrigin)
      ? reqOrigin
      : corsOrigin[0] || '*';
  // 設定允許的來源標頭
  res.setHeader('Access-Control-Allow-Origin', allowedValue);
  // 設定允許的 HTTP 方法
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  // 設定允許的請求標頭
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  // 若為預檢請求 OPTIONS 則直接回傳 204
  if (req.method === 'OPTIONS') {
    // 結束預檢請求
    return res.sendStatus(204);
  }
  // 交棒給下一個中介層或路由
  next();
});

// 設定 Express 提供 public 資料夾內的靜態網頁檔案
app.use(express.static(path.join(__dirname, 'public')));

// 建立 Socket.io 伺服器並設定 CORS 跨網域政策
const io = new Server(server, {
  // 跨網域設定
  cors: {
    // 允許的來源網址
    origin: corsOrigin,
    // 允許的 HTTP 方法
    methods: ['GET', 'POST']
  }
});

// 數值限制輔助函式：將 val 夾制在 [min, max] 之間
function clampNumber(val, min, max, fallback = min) {
  // 轉為數值
  const num = Number(val);
  // 若非有限數值則回傳預設值
  if (!Number.isFinite(num)) return fallback;
  // 回傳限制後的數值
  return Math.max(min, Math.min(max, num));
}

// 整數限制輔助函式：將 val 轉為整數並夾制在 [min, max] 之間
function clampInt(val, min, max, fallback = min) {
  // 轉為數值
  const num = Number(val);
  // 若非有限數值則回傳預設值
  if (!Number.isFinite(num)) return fallback;
  // 四捨五入為整數並夾制範圍
  return Math.max(min, Math.min(max, Math.round(num)));
}

// 清理並限制暱稱長度輔助函式：最多 12 個字
function sanitizeNickname(rawName) {
  // 轉為字串、去除前後空白並裁切至最多 12 個字元
  const cleaned = String(rawName ?? '').trim().slice(0, 12);
  // 若為空字串則給預設暱稱
  return cleaned.length > 0 ? cleaned : '玩家';
}

// 記憶體狀態：所有線上玩家 Map（key 為 socket.id，value 為玩家狀態物件）
const players = new Map();
// 記憶體狀態：本局已完成六題全對的完成順序計數器
let finishOrderCounter = 0;
// 記憶體狀態：排行榜陣列（只存在記憶體中）
let leaderboard = [];

// 依規則重新計算並排序記憶體排行榜
function rebuildLeaderboard() {
  // 將所有玩家轉為排行榜項目陣列
  const list = Array.from(players.values()).map((p) => ({
    // 玩家 socket ID
    id: p.id,
    // 玩家暱稱
    nickname: p.nickname,
    // 角色編號
    characterId: p.characterId,
    // 答對題數（0~6）
    correctCount: p.correctCount,
    // 第一次就答對題數（0~6）
    firstTryCorrectCount: p.firstTryCorrectCount,
    // 是否已完成六題全對
    completedAll: p.completedAll,
    // 完成順序（未完成者為 null）
    finishOrder: p.finishOrder,
    // 完成耗時（毫秒，未完成者為 null）
    elapsedMs: p.elapsedMs
  }));

  // 排序規則：已完成六題全對者排前面 -> 完成順序較小者優先 -> 答對題數高者優先 -> 第一次就答對題數高者優先
  list.sort((a, b) => {
    // 兩者都完成六題全對時依完成順序排序
    if (a.completedAll && b.completedAll) {
      // 比較 finishOrder
      return (a.finishOrder ?? Number.MAX_SAFE_INTEGER) - (b.finishOrder ?? Number.MAX_SAFE_INTEGER);
    }
    // 只有 a 完成則 a 在前
    if (a.completedAll && !b.completedAll) return -1;
    // 只有 b 完成則 b 在前
    if (!a.completedAll && b.completedAll) return 1;
    // 皆未完成時比較答對題數（高到低）
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    // 答對題數相同時比較第一次就答對題數（高到低）
    if (b.firstTryCorrectCount !== a.firstTryCorrectCount) {
      // 回傳差值
      return b.firstTryCorrectCount - a.firstTryCorrectCount;
    }
    // 最後依暱稱字母排序維持穩定順序
    return a.nickname.localeCompare(b.nickname, 'zh-Hant');
  });

  // 儲存最新排行榜
  leaderboard = list;
  // 回傳排行榜
  return leaderboard;
}

// 廣播最新排行榜給所有連線中的客戶端
function broadcastLeaderboard() {
  // 重新建構排行榜
  const rankData = rebuildLeaderboard();
  // 透過 Socket.io 廣播 'rank' 事件
  io.emit('rank', rankData);
}

// 重設整局遊戲狀態（僅在老師驗證密碼成功時呼叫）
function resetGameRound() {
  // 記錄重設當下的伺服器時間戳（毫秒）
  const now = Date.now();
  // 重設完成順序計數器
  finishOrderCounter = 0;

  // 將所有目前在線玩家重設回本局起跑狀態
  for (const p of players.values()) {
    // 重設位置 X
    p.x = 0;
    // 重設位置 Z
    p.z = 0;
    // 重設面向角度
    p.facing = 0;
    // 重設答對題數
    p.correctCount = 0;
    // 重設第一次就答對題數
    p.firstTryCorrectCount = 0;
    // 重設本局開始時間為伺服器時間
    p.joinedAt = now;
    // 重設六題全對旗標
    p.completedAll = false;
    // 重設完成順序
    p.finishOrder = null;
    // 重設完成用時
    p.elapsedMs = null;
  }

  // 廣播已重設的排行榜給大家
  broadcastLeaderboard();
  // 通知所有客戶端本局已重設
  io.emit('reset', { ok: true, serverTime: now });
}

// 監聽 Socket.io 客戶端連線事件
io.on('connection', (socket) => {
  // 記錄新連線的伺服器時間
  const connectedAt = Date.now();

  // 初始化一筆預設玩家資料，等待玩家送出 join 事件更新暱稱與角色編號
  players.set(socket.id, {
    // 連線 ID
    id: socket.id,
    // 預設暱稱（最多 12 字）
    nickname: '玩家',
    // 預設角色編號（1~10）
    characterId: 1,
    // 預設座標 X
    x: 0,
    // 預設座標 Z
    z: 0,
    // 預設面向角度（弧度）
    facing: 0,
    // 答對題數
    correctCount: 0,
    // 第一次就答對題數
    firstTryCorrectCount: 0,
    // 加入／本局開始的伺服器時間
    joinedAt: connectedAt,
    // 是否六題全對
    completedAll: false,
    // 完成順序
    finishOrder: null,
    // 完成耗時（毫秒）
    elapsedMs: null
  });

  // 立即傳送目前排行榜給剛連上的玩家
  socket.emit('rank', rebuildLeaderboard());

  // 監聽玩家加入事件：join（暱稱、角色編號）
  socket.on('join', (payload = {}) => {
    // 若 payload 非物件則視為空物件
    const data = payload && typeof payload === 'object' ? payload : {};
    // 取得目前玩家資料
    const player = players.get(socket.id);
    // 若找不到則結束
    if (!player) return;

    // 檢查並清理暱稱（最多 12 個字）
    const nickname = sanitizeNickname(data.nickname);
    // 檢查角色編號範圍（限制在 1 ~ 20 之間，預設 1）
    const characterId = clampInt(data.characterId, 1, 20, 1);

    // 更新玩家暱稱
    player.nickname = nickname;
    // 更新玩家角色編號
    player.characterId = characterId;
    // 若尚未設定起始時間則用伺服器時間補上
    if (!player.joinedAt) player.joinedAt = Date.now();

    // 排行榜因玩家加入／改名而有變化，廣播 'rank'
    broadcastLeaderboard();
  });

  // 監聽玩家移動事件：move（x、z、面向）
  socket.on('move', (payload = {}) => {
    // 若 payload 非物件則視為空物件
    const data = payload && typeof payload === 'object' ? payload : {};
    // 取得目前玩家資料
    const player = players.get(socket.id);
    // 若找不到則結束
    if (!player) return;

    // 檢查 x 座標範圍（限制在 -500 ~ 500 之間）
    const x = clampNumber(data.x, -500, 500, player.x);
    // 檢查 z 座標範圍（限制在 -500 ~ 500 之間）
    const z = clampNumber(data.z, -500, 500, player.z);
    // 支援欄位名稱 facing 或 rotationY，並限制在 -Math.PI*2 ~ Math.PI*2 之間
    const rawFacing = data.facing !== undefined ? data.facing : data.rotationY;
    // 檢查面向範圍
    const facing = clampNumber(rawFacing, -Math.PI * 2, Math.PI * 2, player.facing);

    // 更新玩家座標與面向
    player.x = x;
    // 更新 Z 座標
    player.z = z;
    // 更新面向
    player.facing = facing;
  });

  // 監聽玩家答題進度事件：progress（答對題數、第一次就答對題數）
  socket.on('progress', (payload = {}) => {
    // 若 payload 非物件則視為空物件
    const data = payload && typeof payload === 'object' ? payload : {};
    // 取得目前玩家資料
    const player = players.get(socket.id);
    // 若找不到則結束
    if (!player) return;

    // 檢查答對題數範圍（0 ~ 6）
    const correctCount = clampInt(data.correctCount, 0, 6, player.correctCount);
    // 檢查第一次就答對題數範圍（0 ~ 6，且不得超過答對題數）
    const rawFirstTry = clampInt(data.firstTryCorrectCount, 0, 6, player.firstTryCorrectCount);
    // 確保第一次就答對題數不會大於總答對題數
    const firstTryCorrectCount = Math.min(rawFirstTry, correctCount);

    // 記錄更新前的數值以判斷排行榜是否真的有變化
    const prevCorrect = player.correctCount;
    // 記錄更新前的第一次答對數
    const prevFirstTry = player.firstTryCorrectCount;
    // 記錄更新前是否已完成六題
    const prevCompleted = player.completedAll;

    // 更新玩家答題統計
    player.correctCount = correctCount;
    // 更新第一次就答對題數
    player.firstTryCorrectCount = firstTryCorrectCount;

    // 當答對題數達到 6 題且尚未記下完成紀錄時，使用「伺服器的時間」計算完成順序與用時
    if (correctCount >= 6 && !player.completedAll) {
      // 取得伺服器當下時間戳記（毫秒）
      const serverNow = Date.now();
      // 遞增完成順序
      finishOrderCounter += 1;
      // 標記已完成六題全對
      player.completedAll = true;
      // 記下完成順序
      player.finishOrder = finishOrderCounter;
      // 以伺服器時間計算總用時（毫秒，最小為 0）
      player.elapsedMs = Math.max(0, serverNow - (player.joinedAt || serverNow));
    }

    // 只要答題進度或完成狀態有變化，就廣播最新排行榜
    if (
      player.correctCount !== prevCorrect ||
      player.firstTryCorrectCount !== prevFirstTry ||
      player.completedAll !== prevCompleted
    ) {
      // 廣播 'rank'
      broadcastLeaderboard();
    }
  });

  // 監聽老師重設事件：reset（需附上密碼且符合環境變數 TEACHER_KEY）
  socket.on('reset', (payload = {}) => {
    // 支援字串或物件格式傳入密碼
    const providedKey =
      typeof payload === 'string'
        ? payload
        : payload && typeof payload === 'object'
        ? String(payload.key ?? payload.password ?? payload.teacherKey ?? '')
        : '';

    // 驗證密碼是否與環境變數 TEACHER_KEY 完全相符
    if (providedKey !== TEACHER_KEY) {
      // 密碼錯誤時僅回覆該玩家驗證失敗，不重設遊戲
      socket.emit('resetResult', { ok: false, message: '教師密碼錯誤' });
      // 結束處理
      return;
    }

    // 密碼正確，執行清空並開新一局
    resetGameRound();
    // 回覆重設成功
    socket.emit('resetResult', { ok: true, message: '已重設並開啟新一局' });
  });

  // 監聽玩家斷線事件
  socket.on('disconnect', () => {
    // 從記憶體移除該玩家
    players.delete(socket.id);
    // 玩家離開後排行榜有變化，廣播 'rank'
    broadcastLeaderboard();
  });
});

// 每 0.1 秒（100 毫秒）將所有玩家的位置廣播給大家
setInterval(() => {
  // 若沒有任何連線玩家則略過廣播
  if (players.size === 0) return;

  // 整理所有玩家位置清單
  const snapshot = Array.from(players.values()).map((p) => ({
    // 玩家 ID
    id: p.id,
    // 玩家暱稱
    nickname: p.nickname,
    // 角色編號
    characterId: p.characterId,
    // X 座標
    x: p.x,
    // Z 座標
    z: p.z,
    // 面向角度
    facing: p.facing
  }));

  // 廣播所有玩家目前位置給所有連線中的客戶端
  io.emit('players', snapshot);
}, 100);

// 啟動 HTTP 伺服器並監聽指定埠號
server.listen(PORT, () => {
  // 印出伺服器啟動資訊
  console.log(`多人遊戲伺服器已啟動：http://localhost:${PORT}（ALLOW_ORIGIN=${ALLOW_ORIGIN}）`);
});