// 宣告 Three.js 場景、透視攝影機與 WebGL 渲染器
let scene, camera, renderer;

// 宣告控制攝影機縮放視距的 viewSize 變數
let viewSize = 54;

// 宣告攝影機觀察與旋轉的中心點
const lookAtTarget = new THREE.Vector3(0, 1, 2);

// 宣告球座標角度（左鍵拖曳旋轉、右鍵拖曳平移、滾輪縮放）
let camYaw = 0.78;

// 宣告攝影機仰角（弧度）
let camPitch = 0.68;

// 宣告是否為第一人稱視角（按 I 鍵切換）
let isFirstPerson = false;

// 宣告第一人稱水平朝向（弧度，0 表示朝 +Z，Math.PI 表示朝 -Z）
let fpYaw = Math.PI;

// 宣告第一人稱上下俯仰角（弧度，正值向上看、負值向下看）
let fpPitch = -0.05;

// 宣告是否正在拖曳旋轉或平移
let isDraggingRotate = false;

// 宣告是否正在拖曳平移
let isDraggingPan = false;

// 宣告上一次滑鼠座標
let lastMouseX = 0;

// 宣告上一次滑鼠 Y 座標
let lastMouseY = 0;

// 宣告調色盤物件 C
const C = {
  water: 0x7dd3fc,
  skyDay: 0xdbeafe,
  skyNight: 0x0f172a,
  orange: 0xf97316,
  platformTop: 0xe2e8f0,
  yellow: 0xfacc15
};

// 宣告放大後的天安門島邊界設定
const TIANANMEN_BOUNDS = {
  minX: 2.5,
  maxX: 25.5,
  minZ: -49.5,
  maxZ: -29.5
};

// 宣告摩天輪島位置、摩天輪狀態與煙火粒子陣列
const FERRIS_ISLAND = { x: -44, z: -22, w: 22, d: 22 };
let ferrisWheelGroup = null;
let ferrisRotorGroup = null;
let ferrisCabins = [];
let ferrisAngle = 0;
let isRidingFerris = false;
let fireworkBursts = [];
let fireworkSpawnTimer = 0;

// 宣告平台、橋樑、集章點、路燈、路人、動態物件與敞篷跑車陣列
let platforms = [];
let bridges = [];
let stampPoints = [];
let lampHeads = [];
let walkers = [];
let movingAgents = [];
let convertibleCars = [];

// 宣告高空捷運車站、車廂與搭乘狀態
const METRO_FARE = 5;
const METRO_ELEVATION = 11.5;
let metroStations = [];
let metroTrainGroup = null;
let metroTrainProgress = 0;
let metroTrainSpeed = 0.0022;
let metroPassengers = [];
let stationPickerEl = null;
let pendingFromStation = null;

// 宣告玩家生命值、受傷冷卻與抗議賺幣冷卻
let playerHp = 100;
let hurtCooldown = 0;
let protestCoinCooldown = 0;
let statusBannerEl = null;

// 宣告玩家控制物件狀態
let playerState = {
  mesh: null,
  leftLeg: null,
  rightLeg: null,
  leftArm: null,
  rightArm: null,
  baseY: 1.2,
  walkSpeed: 0.18,
  driveSpeed: 0.3,
  animPhase: 0,
  drivingCar: null
};

// 宣告目前按下的按鍵集合
const pressedKeys = new Set();

// 宣告空中飛機群組與螺旋槳參考
let airplaneGroup, airplanePropeller;
let airplaneAngle = 0;

// 宣告金幣、得分與已集章集合
let coins = [];
let score = 20;
let stampedPlatforms = new Set();

// 宣告是否為晚上模式與燈光參考
let isNightMode = false;
let ambientLight, dirLight;

// 宣告 HUD、錯誤提示與時間戳記
let hudEl, errEl;
let lastFrameTime = 0;

// ================= mp.js 多人連線與排行榜狀態 =================
let isMpConnected = false;
let myMpId = null;
let myNickname = '玩家';
let myCharacterId = 1;
let myCorrectCount = 0;
let myFirstTryCorrectCount = 0;
let myCompletedAt = null;
let myRoundStartedAt = Date.now();
const remotePlayers = new Map();
let latestRankList = [];
let latestChatLog = [];
let rankPanelEl = null;
let lastMoveEmitTime = 0;

// 建立頭頂暱稱文字精靈（Sprite）
function createNameTagSprite(nameText) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(16, 10, 224, 44);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(nameText || '玩家').slice(0, 12), 128, 32);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.55, 1);
  return sprite;
}

// 建立其他線上玩家的 3D 角色模型
function createRemotePlayerMesh(playerInfo) {
  const g = new THREE.Group();
  const palette = [0x38bdf8, 0xf97316, 0x4ade80, 0xf43f5e, 0xa855f7, 0xfacc15, 0x2dd4bf, 0xfb7185];
  const charNum = Math.max(1, Number(playerInfo.characterId || playerInfo.charId || playerInfo.avatar || 1) || 1);
  const shirtCol = palette[(charNum - 1) % palette.length];
  const limbs = attachLimbs(g, { legColor: 0x1e293b, armColor: shirtCol, bodyY: 0.75, legH: 0.48, armH: 0.42 });

  const torso = makeBox(0.44, 0.54, 0.26, shirtCol);
  torso.position.y = 0.75;
  g.add(torso);

  const head = makeBall(0.22, 0, 0xfdba74);
  head.position.y = 1.22;
  g.add(head);

  const nick = String(playerInfo.nickname || playerInfo.name || '玩家').slice(0, 12);
  const nameSprite = createNameTagSprite(nick);
  nameSprite.position.set(0, 1.85, 0);
  g.add(nameSprite);

  const initX = Number(playerInfo.x) || 0;
  const initY = Number(playerInfo.y !== undefined ? playerInfo.y : playerState.baseY) || playerState.baseY;
  const initZ = Number(playerInfo.z) || 0;
  const initFacing = Number(playerInfo.facing !== undefined ? playerInfo.facing : playerInfo.rotationY || 0) || 0;
  g.position.set(initX, initY, initZ);
  g.rotation.y = initFacing;
  scene.add(g);

  return {
    group: g,
    leftLeg: limbs.leftLeg,
    rightLeg: limbs.rightLeg,
    leftArm: limbs.leftArm,
    rightArm: limbs.rightArm,
    nameSprite: nameSprite,
    lastX: initX,
    lastZ: initZ,
    animPhase: 0
  };
}

// 同步 MP.on('players') 傳來的玩家清單到 3D 場景
function syncRemotePlayers(playersPayload) {
  if (!scene || !playersPayload) return;

  const list = Array.isArray(playersPayload)
    ? playersPayload
    : typeof playersPayload === 'object'
    ? Object.entries(playersPayload).map(([id, val]) => Object.assign({ id }, val))
    : [];

  const activeIds = new Set();

  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!p || !p.id) continue;
    if (!myMpId && p.isSelf) {
      myMpId = p.id;
    }
    if (myMpId && p.id === myMpId) continue;

    activeIds.add(p.id);

    let rp = remotePlayers.get(p.id);
    if (!rp) {
      rp = createRemotePlayerMesh(p);
      remotePlayers.set(p.id, rp);
    }

    const nx = Number(p.x) || 0;
    const ny = Number(p.y !== undefined ? p.y : playerState.baseY) || playerState.baseY;
    const nz = Number(p.z) || 0;
    const facing = Number(p.facing !== undefined ? p.facing : p.rotationY || 0) || 0;
    const movedDist = Math.hypot(nx - rp.lastX, nz - rp.lastZ);

    rp.group.position.set(nx, ny, nz);
    rp.group.rotation.y = facing;

    if (movedDist > 0.01) {
      rp.animPhase += 0.35;
      if (rp.leftLeg) rp.leftLeg.rotation.x = Math.sin(rp.animPhase) * 0.65;
      if (rp.rightLeg) rp.rightLeg.rotation.x = -Math.sin(rp.animPhase) * 0.65;
      if (rp.leftArm) rp.leftArm.rotation.x = -Math.sin(rp.animPhase) * 0.55;
      if (rp.rightArm) rp.rightArm.rotation.x = Math.sin(rp.animPhase) * 0.55;
    } else {
      if (rp.leftLeg) rp.leftLeg.rotation.x = 0;
      if (rp.rightLeg) rp.rightLeg.rotation.x = 0;
      if (rp.leftArm) rp.leftArm.rotation.x = 0;
      if (rp.rightArm) rp.rightArm.rotation.x = 0;
    }

    rp.lastX = nx;
    rp.lastZ = nz;
  }

  for (const [id, rp] of remotePlayers.entries()) {
    if (!activeIds.has(id)) {
      scene.remove(rp.group);
      remotePlayers.delete(id);
    }
  }
}

// 更新排行榜條目並排序
function upsertLeaderboardEntry(entry) {
  if (!entry || !entry.id) return;
  const idx = latestRankList.findIndex((item) => item.id === entry.id);
  if (idx >= 0) {
    latestRankList[idx] = Object.assign({}, latestRankList[idx], entry);
  } else {
    latestRankList.push(entry);
  }

  latestRankList.sort((a, b) => {
    if (a.completedAll && b.completedAll) {
      return (a.elapsedMs || Number.MAX_SAFE_INTEGER) - (b.elapsedMs || Number.MAX_SAFE_INTEGER);
    }
    if (a.completedAll && !b.completedAll) return -1;
    if (!a.completedAll && b.completedAll) return 1;
    if ((b.correctCount || 0) !== (a.correctCount || 0)) {
      return (b.correctCount || 0) - (a.correctCount || 0);
    }
    return (b.firstTryCorrectCount || 0) - (a.firstTryCorrectCount || 0);
  });

  renderMultiplayerPanel();
}

// 建立右上角排行榜、答題進度與聊天面板
function createMultiplayerPanel() {
  if (rankPanelEl && rankPanelEl.parentNode) rankPanelEl.parentNode.removeChild(rankPanelEl);

  rankPanelEl = document.createElement('div');
  rankPanelEl.style.position = 'fixed';
  rankPanelEl.style.top = '14px';
  rankPanelEl.style.right = '14px';
  rankPanelEl.style.width = '276px';
  rankPanelEl.style.background = 'rgba(15, 23, 42, 0.84)';
  rankPanelEl.style.color = '#f8fafc';
  rankPanelEl.style.padding = '12px 14px';
  rankPanelEl.style.borderRadius = '10px';
  rankPanelEl.style.fontSize = '12px';
  rankPanelEl.style.zIndex = '25';
  rankPanelEl.addEventListener('mousedown', (e) => e.stopPropagation());

  document.body.appendChild(rankPanelEl);
  renderMultiplayerPanel();
}

// 重新渲染右上角面板
function renderMultiplayerPanel() {
  if (!rankPanelEl) return;

  const rankRowsHtml =
    latestRankList.length === 0
      ? '<div style="color:#94a3b8;padding:4px 0;">尚無玩家進度資料</div>'
      : latestRankList
          .map((item, idx) => {
            const statusText = item.completedAll
              ? `全對 (${((item.elapsedMs || 0) / 1000).toFixed(1)}s)`
              : `${item.correctCount || 0}/6 題（首對 ${item.firstTryCorrectCount || 0}）`;
            const isSelf = item.id === (myMpId || 'self');
            return `<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid rgba(148,163,184,0.15);color:${
              isSelf ? '#fde047' : '#f1f5f9'
            };"><span>${idx + 1}. ${item.nickname || '玩家'}</span><span>${statusText}</span></div>`;
          })
          .join('');

  const chatRowsHtml =
    latestChatLog.length === 0
      ? '<div style="color:#94a3b8;">尚無聊天訊息</div>'
      : latestChatLog
          .slice(-4)
          .map((m) => `<div style="padding:2px 0;color:#e2e8f0;"><b>${m.sender}:</b> ${m.text}</div>`)
          .join('');

  rankPanelEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
      <b style="font-size:14px;color:#38bdf8;">共用伺服器排行榜</b>
      <span style="color:${isMpConnected ? '#4ade80' : '#f87171'};">${isMpConnected ? '● 已連線' : '○ 連線中'}</span>
    </div>
    <div style="margin-bottom:8px;display:flex;gap:4px;">
      <input id="mpNickInput" type="text" maxlength="12" value="${myNickname}" placeholder="暱稱(最多12字)" style="flex:1;padding:4px 6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:12px;" />
      <input id="mpCharInput" type="number" min="1" max="20" value="${myCharacterId}" style="width:44px;padding:4px 6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:12px;" />
      <button id="mpJoinBtn" style="padding:4px 8px;border:none;border-radius:6px;background:#0284c7;color:#fff;cursor:pointer;font-size:12px;">更新</button>
    </div>
    <div style="max-height:110px;overflow-y:auto;margin-bottom:8px;">${rankRowsHtml}</div>
    <div style="border-top:1px solid rgba(148,163,184,0.25);padding-top:8px;margin-bottom:8px;">
      <div style="margin-bottom:4px;color:#cbd5e1;">答題進度：<b>${myCorrectCount}</b>/6（第一次答對：<b>${myFirstTryCorrectCount}</b>）</div>
      <button id="mpAnsFirstBtn" style="padding:4px 7px;border:none;border-radius:6px;background:#16a34a;color:#fff;cursor:pointer;font-size:11px;">+1 第一次答對</button>
      <button id="mpAnsRetryBtn" style="padding:4px 7px;border:none;border-radius:6px;background:#d97706;color:#fff;cursor:pointer;font-size:11px;">+1 重試答對</button>
      <button id="mpAllSixBtn" style="padding:4px 7px;border:none;border-radius:6px;background:#7c3aed;color:#fff;cursor:pointer;font-size:11px;">六題全對</button>
    </div>
    <div style="border-top:1px solid rgba(148,163,184,0.25);padding-top:8px;">
      <div style="max-height:58px;overflow-y:auto;margin-bottom:4px;font-size:11px;">${chatRowsHtml}</div>
      <div style="display:flex;gap:4px;">
        <input id="mpChatInput" type="text" placeholder="輸入訊息..." style="flex:1;padding:4px 6px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:12px;" />
        <button id="mpChatBtn" style="padding:4px 8px;border:none;border-radius:6px;background:#0ea5e9;color:#fff;cursor:pointer;font-size:12px;">送出</button>
      </div>
    </div>
  `;

  const joinBtn = document.getElementById('mpJoinBtn');
  if (joinBtn) {
    joinBtn.addEventListener('click', () => {
      const nickEl = document.getElementById('mpNickInput');
      const charEl = document.getElementById('mpCharInput');
      myNickname = String(nickEl ? nickEl.value : '玩家').trim().slice(0, 12) || '玩家';
      myCharacterId = Math.max(1, Math.min(20, parseInt(charEl ? charEl.value : '1', 10) || 1));
      if (typeof MP !== 'undefined' && typeof MP.send === 'function') {
        MP.send({
          type: 'profile',
          id: myMpId || 'self',
          nickname: myNickname,
          characterId: myCharacterId
        });
      }
      upsertLeaderboardEntry({
        id: myMpId || 'self',
        nickname: myNickname,
        characterId: myCharacterId,
        correctCount: myCorrectCount,
        firstTryCorrectCount: myFirstTryCorrectCount,
        completedAll: myCorrectCount >= 6,
        elapsedMs: myCompletedAt ? Math.max(0, myCompletedAt - myRoundStartedAt) : null
      });
    });
  }

  const pushProgress = () => {
    const completedAll = myCorrectCount >= 6;
    if (completedAll && !myCompletedAt) {
      myCompletedAt = Date.now();
    }
    const elapsedMs = myCompletedAt ? Math.max(0, myCompletedAt - myRoundStartedAt) : null;

    if (typeof MP !== 'undefined' && typeof MP.progress === 'function') {
      MP.progress({
        nickname: myNickname,
        characterId: myCharacterId,
        correctCount: myCorrectCount,
        firstTryCorrectCount: myFirstTryCorrectCount,
        completedAll: completedAll,
        elapsedMs: elapsedMs
      });
    }

    if (typeof MP !== 'undefined' && typeof MP.send === 'function') {
      MP.send({
        type: 'progress_rank',
        id: myMpId || 'self',
        nickname: myNickname,
        characterId: myCharacterId,
        correctCount: myCorrectCount,
        firstTryCorrectCount: myFirstTryCorrectCount,
        completedAll: completedAll,
        elapsedMs: elapsedMs
      });
    }

    upsertLeaderboardEntry({
      id: myMpId || 'self',
      nickname: myNickname,
      characterId: myCharacterId,
      correctCount: myCorrectCount,
      firstTryCorrectCount: myFirstTryCorrectCount,
      completedAll: completedAll,
      elapsedMs: elapsedMs
    });
  };

  const ansFirstBtn = document.getElementById('mpAnsFirstBtn');
  if (ansFirstBtn) {
    ansFirstBtn.addEventListener('click', () => {
      if (myCorrectCount < 6) {
        myCorrectCount += 1;
        myFirstTryCorrectCount = Math.min(myCorrectCount, myFirstTryCorrectCount + 1);
        pushProgress();
      }
    });
  }

  const ansRetryBtn = document.getElementById('mpAnsRetryBtn');
  if (ansRetryBtn) {
    ansRetryBtn.addEventListener('click', () => {
      if (myCorrectCount < 6) {
        myCorrectCount += 1;
        pushProgress();
      }
    });
  }

  const allSixBtn = document.getElementById('mpAllSixBtn');
  if (allSixBtn) {
    allSixBtn.addEventListener('click', () => {
      myCorrectCount = 6;
      myFirstTryCorrectCount = Math.max(myFirstTryCorrectCount, 6);
      pushProgress();
    });
  }

  const chatBtn = document.getElementById('mpChatBtn');
  const chatInput = document.getElementById('mpChatInput');
  const sendChatText = () => {
    const txt = String(chatInput ? chatInput.value : '').trim();
    if (!txt) return;
    if (typeof MP !== 'undefined' && typeof MP.chat === 'function') {
      MP.chat({ sender: myNickname, text: txt });
    }
    latestChatLog.push({ sender: myNickname, text: txt });
    if (chatInput) chatInput.value = '';
    renderMultiplayerPanel();
  };
  if (chatBtn) chatBtn.addEventListener('click', sendChatText);
  if (chatInput) {
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendChatText();
      }
    });
  }
}

// 初始化 mp.js 連線與事件監聽
function initMpConnection() {
  if (typeof MP === 'undefined') {
    showError('找不到 mp.js，請確認 mp.js 已正確載入');
    return;
  }

  const targetUrl = typeof SERVER_URL !== 'undefined' ? SERVER_URL : 'https://cfchen58.synology.me:3443';

  if (typeof MP.on === 'function') {
    MP.on('players', (playersData) => {
      isMpConnected = true;
      syncRemotePlayers(playersData);
      renderMultiplayerPanel();
    });

    MP.on('chat', (msg) => {
      const sender = (msg && (msg.sender || msg.nickname || msg.from)) || '玩家';
      const text = typeof msg === 'string' ? msg : (msg && (msg.text || msg.message)) || '';
      if (text) {
        latestChatLog.push({ sender, text });
        renderMultiplayerPanel();
      }
    });
  }

  if (typeof MP.onMessage === 'function') {
    MP.onMessage((payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'progress_rank') {
        upsertLeaderboardEntry(payload);
      } else if (payload.type === 'reset_round') {
        myCorrectCount = 0;
        myFirstTryCorrectCount = 0;
        myCompletedAt = null;
        myRoundStartedAt = Date.now();
        latestRankList = [];
        renderMultiplayerPanel();
        showBanner('本局已重設！', '#16a34a');
      } else if (payload.type === 'chat') {
        latestChatLog.push({ sender: payload.sender || '玩家', text: payload.text || '' });
        renderMultiplayerPanel();
      }
    });
  }

  if (typeof MP.connect === 'function') {
    MP.connect(targetUrl, {
      nickname: myNickname,
      characterId: myCharacterId
    });
    isMpConnected = true;
    renderMultiplayerPanel();
  }
}

// 每 0.1 秒送出本地玩家座標（含高度 y）與面向
function emitPlayerMoveIfReady(nowMs) {
  if (!playerState.mesh || typeof MP === 'undefined' || typeof MP.move !== 'function') return;
  if (nowMs - lastMoveEmitTime < 100) return;
  lastMoveEmitTime = nowMs;

  const activeObj = playerState.drivingCar ? playerState.drivingCar.mesh : playerState.mesh;
  MP.move({
    x: Number(activeObj.position.x.toFixed(2)),
    y: Number(activeObj.position.y.toFixed(2)),
    z: Number(activeObj.position.z.toFixed(2)),
    facing: Number(activeObj.rotation.y.toFixed(3)),
    nickname: myNickname,
    characterId: myCharacterId,
    isRidingFerris: isRidingFerris
  });
}

// 顯示短暫提示訊息
function showBanner(text, bgColor = 'rgba(15, 23, 42, 0.88)') {
  if (!statusBannerEl) {
    statusBannerEl = document.createElement('div');
    statusBannerEl.style.position = 'fixed';
    statusBannerEl.style.bottom = '54px';
    statusBannerEl.style.left = '50%';
    statusBannerEl.style.transform = 'translateX(-50%)';
    statusBannerEl.style.padding = '8px 16px';
    statusBannerEl.style.borderRadius = '999px';
    statusBannerEl.style.color = '#ffffff';
    statusBannerEl.style.fontSize = '13px';
    statusBannerEl.style.fontFamily = 'sans-serif';
    statusBannerEl.style.zIndex = '40';
    statusBannerEl.style.pointerEvents = 'none';
    document.body.appendChild(statusBannerEl);
  }
  statusBannerEl.style.background = bgColor;
  statusBannerEl.textContent = text;
  statusBannerEl.style.display = 'block';
  if (statusBannerEl._hideTimer) clearTimeout(statusBannerEl._hideTimer);
  statusBannerEl._hideTimer = setTimeout(() => {
    if (statusBannerEl) statusBannerEl.style.display = 'none';
  }, 2600);
}

// 在畫面上顯示錯誤訊息
function showError(msg) {
  if (!errEl) {
    errEl = document.createElement('div');
    errEl.style.position = 'fixed';
    errEl.style.bottom = '14px';
    errEl.style.left = '14px';
    errEl.style.background = 'rgba(185, 28, 28, 0.92)';
    errEl.style.color = '#ffffff';
    errEl.style.padding = '10px 14px';
    errEl.style.borderRadius = '8px';
    errEl.style.fontFamily = 'monospace';
    errEl.style.fontSize = '13px';
    errEl.style.zIndex = '9999';
    document.body.appendChild(errEl);
  }
  errEl.textContent = '錯誤：' + msg;
}

window.addEventListener('error', (e) => {
  showError(e.message || String(e));
});

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function distToSegment2D(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq === 0) return Math.hypot(px - ax, pz - az);
  const t = clamp((wx * vx + wz * vz) / lenSq, 0, 1);
  const projX = ax + t * vx;
  const projZ = az + t * vz;
  return Math.hypot(px - projX, pz - projZ);
}

function isOnWalkableSurface(x, z, margin = 0.45) {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    const halfW = Math.max(0.5, p.w / 2 - margin);
    const halfD = Math.max(0.5, p.d / 2 - margin);
    if (Math.abs(x - p.x) <= halfW && Math.abs(z - p.z) <= halfD) {
      return true;
    }
  }
  for (let i = 0; i < bridges.length; i++) {
    const b = bridges[i];
    const d = distToSegment2D(x, z, b.start.x, b.start.z, b.end.x, b.end.z);
    const halfBridgeW = Math.max(0.45, b.width / 2 - 0.3);
    if (d <= halfBridgeW) {
      return true;
    }
  }
  return false;
}

function randomTiananmenPoint(y = 1.2) {
  const rx = TIANANMEN_BOUNDS.minX + Math.random() * (TIANANMEN_BOUNDS.maxX - TIANANMEN_BOUNDS.minX);
  const rz = TIANANMEN_BOUNDS.minZ + Math.random() * (TIANANMEN_BOUNDS.maxZ - TIANANMEN_BOUNDS.minZ);
  return new THREE.Vector3(rx, y, rz);
}

function createHazardStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1e293b';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 32 - 256, 256);
    ctx.lineTo(i - 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 0.5);
  return tex;
}

function makeBox(w, h, d, color, flat = true, roughness = 0.7) {
  const mat = new THREE.MeshStandardMaterial({
    color: color,
    roughness: roughness,
    flatShading: flat
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeCyl(rTop, rBot, h, seg, color, flat = true, roughness = 0.7) {
  const mat = new THREE.MeshStandardMaterial({
    color: color,
    roughness: roughness,
    flatShading: flat
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeBall(r, detail, color, flat = true, roughness = 0.6) {
  const mat = new THREE.MeshStandardMaterial({
    color: color,
    roughness: roughness,
    flatShading: flat
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function attachLimbs(group, options = {}) {
  const legColor = options.legColor || 0x1e293b;
  const armColor = options.armColor || 0xfdba74;
  const bodyY = options.bodyY || 0.75;
  const legH = options.legH || 0.46;
  const armH = options.armH || 0.42;

  const leftLeg = makeBox(0.14, legH, 0.14, legColor);
  leftLeg.position.set(-0.11, legH / 2, 0);
  group.add(leftLeg);

  const rightLeg = makeBox(0.14, legH, 0.14, legColor);
  rightLeg.position.set(0.11, legH / 2, 0);
  group.add(rightLeg);

  const leftArm = makeBox(0.12, armH, 0.12, armColor);
  leftArm.position.set(-0.29, bodyY, 0);
  group.add(leftArm);

  const rightArm = makeBox(0.12, armH, 0.12, armColor);
  rightArm.position.set(0.29, bodyY, 0);
  group.add(rightArm);

  return { leftLeg, rightLeg, leftArm, rightArm };
}

function buildFerrisWheel(x, y, z) {
  ferrisWheelGroup = new THREE.Group();
  ferrisWheelGroup.position.set(x, y, z);

  const hubY = 7.2;
  const wheelR = 5.4;

  [-1.35, 1.35].forEach((sideZ) => {
    const legA = makeBox(0.32, 8.2, 0.32, 0xe2e8f0, false, 0.4);
    legA.position.set(2.4, 3.8, sideZ);
    legA.rotation.z = 0.31;
    ferrisWheelGroup.add(legA);

    const legB = makeBox(0.32, 8.2, 0.32, 0xe2e8f0, false, 0.4);
    legB.position.set(-2.4, 3.8, sideZ);
    legB.rotation.z = -0.31;
    ferrisWheelGroup.add(legB);
  });

  const axle = makeCyl(0.26, 0.26, 3.2, 10, 0x94a3b8, false, 0.3);
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, hubY, 0);
  ferrisWheelGroup.add(axle);

  ferrisRotorGroup = new THREE.Group();
  ferrisRotorGroup.position.set(0, hubY, 0);

  const glowMats = [];
  const lampColors = [0xf43f5e, 0x38bdf8, 0xfacc15, 0xa855f7, 0x4ade80, 0xf97316];

  [-1.05, 1.05].forEach((rimZ, rimIdx) => {
    const segs = 24;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const rx = Math.cos(ang) * wheelR;
      const ry = Math.sin(ang) * wheelR;
      const lightMat = new THREE.MeshStandardMaterial({
        color: lampColors[(i + rimIdx) % lampColors.length],
        emissive: lampColors[(i + rimIdx) % lampColors.length],
        emissiveIntensity: 0.25,
        roughness: 0.2
      });
      glowMats.push(lightMat);
      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.22), lightMat);
      segMesh.position.set(rx, ry, rimZ);
      segMesh.rotation.z = ang + Math.PI / 2;
      segMesh.castShadow = true;
      ferrisRotorGroup.add(segMesh);
    }

    for (let s = 0; s < 8; s++) {
      const spokeAng = (s / 8) * Math.PI * 2;
      const spoke = makeBox(0.12, wheelR * 2, 0.12, 0xf8fafc, false, 0.35);
      spoke.rotation.z = spokeAng;
      spoke.position.set(0, 0, rimZ);
      ferrisRotorGroup.add(spoke);
    }
  });

  ferrisCabins = [];
  for (let c = 0; c < 8; c++) {
    const ang = (c / 8) * Math.PI * 2;
    const cabin = new THREE.Group();
    cabin.position.set(Math.cos(ang) * wheelR, Math.sin(ang) * wheelR, 0);

    const cabBody = makeBox(1.35, 1.1, 1.45, lampColors[c % lampColors.length], false, 0.3);
    cabBody.position.y = -0.65;
    cabin.add(cabBody);

    const cabWinMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 0.25,
      roughness: 0.2
    });
    glowMats.push(cabWinMat);
    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 1.5), cabWinMat);
    cabWin.position.y = -0.45;
    cabin.add(cabWin);

    ferrisRotorGroup.add(cabin);
    ferrisCabins.push({ group: cabin, baseAngle: ang });
  }

  glowMats.forEach((m) => {
    lampHeads.push({ cap: null, bulb: null, bulbMat: m });
  });

  ferrisWheelGroup.add(ferrisRotorGroup);
  scene.add(ferrisWheelGroup);
}

function toggleFerrisWheelRide() {
  if (!ferrisWheelGroup || !playerState.mesh) return;

  if (isRidingFerris) {
    isRidingFerris = false;
    playerState.mesh.visible = true;
    playerState.mesh.position.set(FERRIS_ISLAND.x + 2.5, playerState.baseY, FERRIS_ISLAND.z + 4.5);
    updateCameraFromAngles();
    updateHud();
    showBanner('已離開摩天輪，回到摩天輪島！', '#16a34a');
    return;
  }

  const distToWheel = Math.hypot(
    playerState.mesh.position.x - FERRIS_ISLAND.x,
    playerState.mesh.position.z - FERRIS_ISLAND.z
  );
  if (distToWheel > 9.5) {
    showBanner('請走到摩天輪島的摩天輪附近再按 F 搭乘！', '#f59e0b');
    return;
  }

  if (playerState.drivingCar) {
    playerState.drivingCar.isPlayerDriven = false;
    playerState.drivingCar.manualDrive = false;
    playerState.drivingCar = null;
  }

  isRidingFerris = true;
  playerState.mesh.visible = false;
  if (!isFirstPerson) isFirstPerson = true;
  requestFpPointerLock();
  updateHud();
  showBanner('已登上摩天輪！欣賞高空景色與煙火，再按 F 下車。', '#a855f7');
}

function updateFerrisWheel(dtSeconds) {
  if (!ferrisRotorGroup) return;

  const stepAng = 0.28 * clamp(dtSeconds, 0.004, 0.08);
  ferrisAngle += stepAng;
  ferrisRotorGroup.rotation.z = ferrisAngle;

  for (let i = 0; i < ferrisCabins.length; i++) {
    const cab = ferrisCabins[i];
    cab.group.rotation.z = -ferrisAngle;
  }

  if (isRidingFerris && playerState.mesh) {
    const hubWorld = new THREE.Vector3(FERRIS_ISLAND.x, 1.2 + 7.2, FERRIS_ISLAND.z);
    const wheelR = 5.4;
    const cabX = hubWorld.x + Math.cos(ferrisAngle) * wheelR;
    const cabY = hubWorld.y + Math.sin(ferrisAngle) * wheelR - 0.35;
    const cabZ = hubWorld.z;

    playerState.mesh.position.set(cabX, cabY, cabZ);

    if (isFirstPerson && camera) {
      const eyeY = cabY + 0.65;
      camera.position.set(cabX, eyeY, cabZ);
      const cosPitch = Math.cos(fpPitch);
      const lookPt = new THREE.Vector3(
        cabX + Math.sin(fpYaw) * cosPitch * 14,
        eyeY + Math.sin(fpPitch) * 14,
        cabZ + Math.cos(fpYaw) * cosPitch * 14
      );
      camera.lookAt(lookPt);
    }
  }
}

function spawnFerrisFirework() {
  const bx = FERRIS_ISLAND.x + (Math.random() - 0.5) * 14;
  const by = 14 + Math.random() * 8;
  const bz = FERRIS_ISLAND.z + (Math.random() - 0.5) * 14;

  const palette = [0xf43f5e, 0xfacc15, 0x38bdf8, 0xa855f7, 0x4ade80, 0xfb923c];
  const col = palette[Math.floor(Math.random() * palette.length)];

  const count = 22;
  const particles = [];

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const spd = 3.2 + Math.random() * 4.5;

    const vx = Math.sin(phi) * Math.cos(theta) * spd;
    const vy = Math.abs(Math.cos(phi)) * spd * 0.85 + 1.5;
    const vz = Math.sin(phi) * Math.sin(theta) * spd;

    const pMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: isNightMode ? 3.2 : 1.5,
      roughness: 0.2
    });
    const pMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), pMat);
    pMesh.position.set(bx, by, bz);
    scene.add(pMesh);

    particles.push({
      mesh: pMesh,
      mat: pMat,
      vx: vx,
      vy: vy,
      vz: vz,
      life: 1.35 + Math.random() * 0.45
    });
  }

  fireworkBursts.push({ particles: particles, age: 0 });
}

function updateFireworks(dtSeconds) {
  fireworkSpawnTimer += dtSeconds;
  const interval = isNightMode ? 0.65 : 1.4;

  if (fireworkSpawnTimer >= interval) {
    fireworkSpawnTimer = 0;
    spawnFerrisFirework();
    if (isNightMode && Math.random() < 0.45) {
      spawnFerrisFirework();
    }
  }

  for (let b = fireworkBursts.length - 1; b >= 0; b--) {
    const burst = fireworkBursts[b];
    burst.age += dtSeconds;
    let aliveCount = 0;

    for (let p = 0; p < burst.particles.length; p++) {
      const pt = burst.particles[p];
      if (pt.life <= 0) continue;
      pt.life -= dtSeconds;
      if (pt.life <= 0) {
        pt.mesh.visible = false;
        continue;
      }
      aliveCount++;
      pt.vy -= 5.2 * dtSeconds;
      pt.vx *= 0.985;
      pt.vz *= 0.985;
      pt.mesh.position.x += pt.vx * dtSeconds;
      pt.mesh.position.y += pt.vy * dtSeconds;
      pt.mesh.position.z += pt.vz * dtSeconds;
      const s = clamp(pt.life * 0.8, 0.1, 1.2);
      pt.mesh.scale.set(s, s, s);
      pt.mat.emissiveIntensity = isNightMode ? 3.2 : 1.4;
    }

    if (aliveCount === 0) {
      for (let p = 0; p < burst.particles.length; p++) {
        scene.remove(burst.particles[p].mesh);
        burst.particles[p].mesh.geometry.dispose();
        burst.particles[p].mat.dispose();
      }
      fireworkBursts.splice(b, 1);
    }
  }
}

function buildElevatedMetroSystem() {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    const sx = p.x;
    const sy = METRO_ELEVATION;
    const sz = p.z;

    const pillarH = sy - 1.2;
    const pillar = makeCyl(0.32, 0.42, pillarH, 8, 0x475569);
    pillar.position.set(sx, 1.2 + pillarH / 2, sz);
    scene.add(pillar);

    const groundKiosk = new THREE.Group();
    groundKiosk.position.set(sx - 2.2, 1.2, sz + 2.2);
    const gkPole = makeCyl(0.12, 0.14, 2.4, 8, 0x0284c7);
    gkPole.position.y = 1.2;
    groundKiosk.add(gkPole);
    const gkSign = makeBox(1.5, 0.55, 0.35, 0x0284c7);
    gkSign.position.y = 2.55;
    groundKiosk.add(gkSign);
    scene.add(groundKiosk);

    const stationGroup = new THREE.Group();
    stationGroup.position.set(sx, sy, sz);
    const deck = makeBox(5.2, 0.45, 5.2, 0x334155);
    deck.position.y = -0.22;
    stationGroup.add(deck);
    const roof = makeBox(4.8, 0.25, 4.8, 0x0284c7);
    roof.position.y = 2.6;
    stationGroup.add(roof);
    [
      [-2.1, -2.1],
      [2.1, -2.1],
      [-2.1, 2.1],
      [2.1, 2.1]
    ].forEach(([cx, cz]) => {
      const col = makeCyl(0.1, 0.1, 2.6, 6, 0xe2e8f0);
      col.position.set(cx, 1.3, cz);
      stationGroup.add(col);
    });
    scene.add(stationGroup);

    metroStations.push({
      index: i,
      name: p.name + '站',
      platformName: p.name,
      x: sx,
      y: sy,
      z: sz
    });
  }

  for (let i = 0; i < metroStations.length; i++) {
    const a = metroStations[i];
    const b = metroStations[(i + 1) % metroStations.length];
    const pA = new THREE.Vector3(a.x, a.y - 0.32, a.z);
    const pB = new THREE.Vector3(b.x, b.y - 0.32, b.z);
    const spanLen = pA.distanceTo(pB);
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);

    const trackSeg = new THREE.Group();
    trackSeg.position.copy(mid);
    trackSeg.lookAt(pB);

    const girder = makeBox(1.3, 0.24, spanLen, 0x334155, false, 0.5);
    girder.position.y = -0.14;
    trackSeg.add(girder);

    [-0.48, 0.48].forEach((rx) => {
      const rail = makeBox(0.11, 0.12, spanLen, 0xcbd5e1, false, 0.25);
      rail.position.set(rx, 0.04, 0);
      trackSeg.add(rail);
    });

    [-0.68, 0.68].forEach((gx) => {
      const guide = makeBox(0.08, 0.18, spanLen, 0x0284c7, false, 0.35);
      guide.position.set(gx, 0.06, 0);
      trackSeg.add(guide);
    });

    const sleeperCount = Math.max(2, Math.floor(spanLen / 2.4));
    for (let s = 1; s < sleeperCount; s++) {
      const szLocal = -spanLen / 2 + (spanLen / sleeperCount) * s;
      const sleeper = makeBox(1.18, 0.07, 0.24, 0x64748b, true, 0.8);
      sleeper.position.set(0, -0.02, szLocal);
      trackSeg.add(sleeper);
    }

    if (spanLen > 18) {
      const midPierH = Math.max(2, mid.y);
      const midPier = makeCyl(0.18, 0.24, midPierH, 8, 0x475569);
      const pierWorldPos = new THREE.Vector3(mid.x, midPierH / 2 - 0.35, mid.z);
      midPier.position.copy(pierWorldPos);
      scene.add(midPier);
    }

    scene.add(trackSeg);
  }

  metroTrainGroup = new THREE.Group();
  const car1 = makeBox(2.24, 1.48, 4.2, 0x0284c7, false, 0.3);
  car1.position.set(0, 0.86, 1.6);
  metroTrainGroup.add(car1);
  const win1 = makeBox(2.3, 0.46, 3.5, 0xe0f2fe, false, 0.15);
  win1.position.set(0, 1.08, 1.6);
  metroTrainGroup.add(win1);
  const frontGlass = makeBox(1.9, 0.56, 0.12, 0xf0f9ff, false, 0.1);
  frontGlass.position.set(0, 1.04, 3.72);
  metroTrainGroup.add(frontGlass);
  const ac1 = makeBox(1.2, 0.2, 2.2, 0xcbd5e1, false, 0.5);
  ac1.position.set(0, 1.68, 1.6);
  metroTrainGroup.add(ac1);

  const car2 = makeBox(2.24, 1.48, 4.2, 0x0369a1, false, 0.3);
  car2.position.set(0, 0.86, -3.0);
  metroTrainGroup.add(car2);
  const win2 = makeBox(2.3, 0.46, 3.5, 0xe0f2fe, false, 0.15);
  win2.position.set(0, 1.08, -3.0);
  metroTrainGroup.add(win2);
  const ac2 = makeBox(1.2, 0.2, 2.2, 0xcbd5e1, false, 0.5);
  ac2.position.set(0, 1.68, -3.0);
  metroTrainGroup.add(ac2);

  metroTrainGroup.position.set(metroStations[0].x, metroStations[0].y + 0.05, metroStations[0].z);
  scene.add(metroTrainGroup);
}

function getMetroPositionAtProgress(prog) {
  if (metroStations.length === 0) return new THREE.Vector3(0, METRO_ELEVATION, 0);
  const n = metroStations.length;
  const wrapped = ((prog % n) + n) % n;
  const idxA = Math.floor(wrapped);
  const idxB = (idxA + 1) % n;
  const frac = wrapped - idxA;
  const sA = metroStations[idxA];
  const sB = metroStations[idxB];
  return new THREE.Vector3(
    sA.x + (sB.x - sA.x) * frac,
    METRO_ELEVATION + 0.05,
    sA.z + (sB.z - sA.z) * frac
  );
}

function findNearestMetroStation(x, z, maxDist = 6.5) {
  let best = null;
  let bestDist = maxDist;
  for (let i = 0; i < metroStations.length; i++) {
    const st = metroStations[i];
    const d = Math.hypot(st.x - x, st.z - z);
    if (d <= bestDist) {
      bestDist = d;
      best = st;
    }
  }
  return best;
}

function closeStationPicker() {
  if (stationPickerEl && stationPickerEl.parentNode) {
    stationPickerEl.parentNode.removeChild(stationPickerEl);
  }
  stationPickerEl = null;
  pendingFromStation = null;
}

function boardMetroToStation(fromStation, destStation) {
  const alreadyRiding = metroPassengers.some((mp) => mp.kind === 'player');
  if (alreadyRiding) {
    showBanner('你已在高空捷運上囉！', '#0284c7');
    return;
  }
  if (fromStation.index === destStation.index) {
    showBanner('你已經在 ' + destStation.name + ' 啦！', '#f59e0b');
    return;
  }
  if (score < METRO_FARE) {
    showBanner(`金幣不足！搭乘捷運一趟需要 ${METRO_FARE} 元，快去天安門抗議賺金幣吧！`, '#dc2626');
    return;
  }
  score -= METRO_FARE;
  if (playerState.drivingCar) {
    playerState.drivingCar.isPlayerDriven = false;
    playerState.drivingCar.manualDrive = false;
    playerState.drivingCar = null;
    if (playerState.mesh) playerState.mesh.visible = true;
  }
  isRidingFerris = false;
  metroPassengers.push({
    kind: 'player',
    agent: null,
    destStationIndex: destStation.index,
    boardCooldown: 0
  });
  if (!isFirstPerson) {
    isFirstPerson = true;
  }
  requestFpPointerLock();
  closeStationPicker();
  updateMetroSystem(0.016);
  updateHud();
  showBanner(`已支付 ${METRO_FARE} 元，搭乘高空捷運前往【${destStation.name}】！`, '#0284c7');
}

function openStationPicker(nearStation) {
  closeStationPicker();
  pendingFromStation = nearStation;
  if (isFirstPerson) requestFpPointerLock();

  stationPickerEl = document.createElement('div');
  stationPickerEl.style.position = 'fixed';
  stationPickerEl.style.top = '50%';
  stationPickerEl.style.left = '50%';
  stationPickerEl.style.transform = 'translate(-50%, -50%)';
  stationPickerEl.style.background = 'rgba(15, 23, 42, 0.92)';
  stationPickerEl.style.border = '2px solid #38bdf8';
  stationPickerEl.style.borderRadius = '12px';
  stationPickerEl.style.padding = '16px 20px';
  stationPickerEl.style.color = '#f8fafc';
  stationPickerEl.style.fontFamily = 'sans-serif';
  stationPickerEl.style.zIndex = '60';
  stationPickerEl.style.minWidth = '300px';

  const title = document.createElement('div');
  title.innerHTML = `<b style="font-size:16px;color:#38bdf8;">高空捷運選站（目前：${nearStation.name}）</b><div style="font-size:12px;color:#fde047;margin-top:4px;">票價：一趟 ${METRO_FARE} 元 ｜ 金幣：${score} 元 ｜ 按數字鍵 1~${metroStations.length} 選站</div>`;
  stationPickerEl.appendChild(title);

  const btnList = document.createElement('div');
  btnList.style.display = 'grid';
  btnList.style.gridTemplateColumns = '1fr 1fr';
  btnList.style.gap = '8px';
  btnList.style.marginTop = '12px';

  metroStations.forEach((st, idx) => {
    const btn = document.createElement('button');
    btn.textContent = st.index === nearStation.index ? `${idx + 1}. ${st.name}（目前）` : `${idx + 1}. ${st.name}（-${METRO_FARE}元）`;
    btn.disabled = st.index === nearStation.index;
    btn.style.padding = '8px 10px';
    btn.style.borderRadius = '8px';
    btn.style.border = 'none';
    btn.style.cursor = btn.disabled ? 'default' : 'pointer';
    btn.style.background = btn.disabled ? '#334155' : '#0284c7';
    btn.style.color = '#ffffff';
    btn.style.fontSize = '13px';
    btn.addEventListener('click', () => {
      boardMetroToStation(nearStation, st);
    });
    btnList.appendChild(btn);
  });

  stationPickerEl.appendChild(btnList);

  const cancelBtn = document.createElement('button');
  cancelBtn.textContent = '取消（ESC）';
  cancelBtn.style.marginTop = '12px';
  cancelBtn.style.width = '100%';
  cancelBtn.style.padding = '7px';
  cancelBtn.style.borderRadius = '8px';
  cancelBtn.style.border = '1px solid #64748b';
  cancelBtn.style.background = 'transparent';
  cancelBtn.style.color = '#cbd5e1';
  cancelBtn.style.cursor = 'pointer';
  cancelBtn.addEventListener('click', closeStationPicker);
  stationPickerEl.appendChild(cancelBtn);

  document.body.appendChild(stationPickerEl);
}

function triggerMetroInteraction() {
  if (stationPickerEl) {
    closeStationPicker();
    return;
  }
  if (!playerState.mesh) return;
  const nearStation = findNearestMetroStation(playerState.mesh.position.x, playerState.mesh.position.z, 6.5);
  if (!nearStation) {
    showBanner('請走到任一座島嶼的捷運站牌附近再按 M 搭車！', '#f59e0b');
    return;
  }
  openStationPicker(nearStation);
}

function assignNpcMetroRider() {
  const npcRiders = metroPassengers.filter((mp) => mp.kind === 'npc');
  if (npcRiders.length >= 3 || walkers.length === 0 || metroStations.length < 2) return;
  const candidates = walkers.filter((w) => {
    if (w.confinedToIsland || w.isSoldier || w.knockedDown) return false;
    return !metroPassengers.some((mp) => mp.kind === 'npc' && mp.agent === w);
  });
  if (candidates.length === 0) return;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const startSt = findNearestMetroStation(chosen.mesh.position.x, chosen.mesh.position.z, 18) || metroStations[0];
  let destIdx = Math.floor(Math.random() * metroStations.length);
  if (destIdx === startSt.index) destIdx = (destIdx + 1) % metroStations.length;
  chosen.mesh.position.set(startSt.x, METRO_ELEVATION + 0.15, startSt.z);
  metroPassengers.push({
    kind: 'npc',
    agent: chosen,
    destStationIndex: destIdx,
    boardCooldown: 0
  });
}

function updateMetroSystem(dtSeconds) {
  if (!metroTrainGroup || metroStations.length === 0) return;

  metroTrainProgress += metroTrainSpeed * clamp(dtSeconds * 60, 0.4, 2.2);

  const trainPos = getMetroPositionAtProgress(metroTrainProgress);
  metroTrainGroup.position.copy(trainPos);

  const nextPos = getMetroPositionAtProgress(metroTrainProgress + 0.05);
  metroTrainGroup.lookAt(nextPos.x, trainPos.y, nextPos.z);

  const trainFwd = new THREE.Vector3().subVectors(nextPos, trainPos).setY(0).normalize();
  const trainYaw = Math.atan2(trainFwd.x, trainFwd.z);

  if (Math.random() < 0.015) {
    assignNpcMetroRider();
  }

  for (let i = metroPassengers.length - 1; i >= 0; i--) {
    const mp = metroPassengers[i];
    const destSt = metroStations[mp.destStationIndex];
    const distToDest = Math.hypot(trainPos.x - destSt.x, trainPos.z - destSt.z);

    if (mp.kind === 'player' && playerState.mesh) {
      playerState.mesh.visible = false;
      playerState.mesh.position.set(
        trainPos.x + trainFwd.x * 1.1,
        trainPos.y + 0.95,
        trainPos.z + trainFwd.z * 1.1
      );
      playerState.mesh.rotation.y = trainYaw;

      if (isFirstPerson && camera) {
        const eyeX = trainPos.x + trainFwd.x * 1.25;
        const eyeY = trainPos.y + 1.35;
        const eyeZ = trainPos.z + trainFwd.z * 1.25;
        camera.position.set(eyeX, eyeY, eyeZ);
        const lookX = eyeX + trainFwd.x * 14;
        const lookY = eyeY - 0.6;
        const lookZ = eyeZ + trainFwd.z * 14;
        camera.lookAt(lookX, lookY, lookZ);
      }

      if (distToDest < 2.2) {
        const dropX = destSt.x + 1.4;
        const dropZ = destSt.z + 1.4;
        playerState.mesh.position.set(dropX, playerState.baseY, dropZ);
        playerState.mesh.visible = true;
        fpYaw = trainYaw;
        metroPassengers.splice(i, 1);
        updateCameraFromAngles();
        updateHud();
        showBanner(`已抵達【${destSt.name}】，歡迎下車！`, '#16a34a');
      }
    } else if (mp.kind === 'npc' && mp.agent) {
      if (mp.agent.confinedToIsland) {
        const safePt = randomTiananmenPoint(mp.agent.baseY);
        mp.agent.mesh.position.copy(safePt);
        metroPassengers.splice(i, 1);
        continue;
      }
      mp.agent.mesh.position.set(trainPos.x, trainPos.y + 0.72, trainPos.z);
      if (distToDest < 2.2) {
        const landX = clamp(destSt.x + 1.2, -48, 48);
        const landZ = clamp(destSt.z + 1.2, -48, 36);
        mp.agent.mesh.position.set(landX, mp.agent.baseY, landZ);
        metroPassengers.splice(i, 1);
      }
    }
  }
}

function requestFpPointerLock() {
  if (!renderer || !renderer.domElement) return;
  if (document.pointerLockElement === renderer.domElement) return;
  if (renderer.domElement.requestPointerLock) {
    const promise = renderer.domElement.requestPointerLock();
    if (promise && typeof promise.catch === 'function') {
      promise.catch(() => {});
    }
  }
}

function exitFpPointerLock() {
  if (document.pointerLockElement && document.exitPointerLock) {
    document.exitPointerLock();
  }
}

function updateCameraFromAngles() {
  if (!camera) return;
  if (isFirstPerson && (metroPassengers.some((mp) => mp.kind === 'player') || isRidingFerris)) return;

  if (isFirstPerson && playerState.mesh) {
    const basePos = playerState.drivingCar ? playerState.drivingCar.mesh.position : playerState.mesh.position;
    const eyeY = playerState.drivingCar ? basePos.y + 1.55 : basePos.y + 1.32;
    const eyePos = new THREE.Vector3(basePos.x, eyeY, basePos.z);
    const cosPitch = Math.cos(fpPitch);
    const lookPt = new THREE.Vector3(
      eyePos.x + Math.sin(fpYaw) * cosPitch * 10,
      eyeY + Math.sin(fpPitch) * 10,
      eyePos.z + Math.cos(fpYaw) * cosPitch * 10
    );
    camera.position.copy(eyePos);
    camera.lookAt(lookPt);
    return;
  }

  const horizDist = Math.cos(camPitch) * viewSize;
  const cx = lookAtTarget.x + Math.sin(camYaw) * horizDist;
  const cy = lookAtTarget.y + Math.sin(camPitch) * viewSize;
  const cz = lookAtTarget.z + Math.cos(camYaw) * horizDist;
  camera.position.set(cx, cy, cz);
  camera.lookAt(lookAtTarget);
}

function toggleFirstPersonView() {
  isFirstPerson = !isFirstPerson;
  if (isFirstPerson && playerState.mesh) {
    const srcObj = playerState.drivingCar ? playerState.drivingCar.mesh : playerState.mesh;
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(srcObj.quaternion);
    fpYaw = Math.atan2(fwd.x, fwd.z);
    fpPitch = -0.05;
    requestFpPointerLock();
  } else {
    exitFpPointerLock();
  }
  updateCameraFromAngles();
  updateHud();
}

function findNearestConvertible(pos, maxDist = 3.5) {
  let bestCar = null;
  let bestDist = maxDist;
  for (let i = 0; i < convertibleCars.length; i++) {
    const car = convertibleCars[i];
    const d = Math.hypot(car.mesh.position.x - pos.x, car.mesh.position.z - pos.z);
    if (d <= bestDist) {
      bestDist = d;
      bestCar = car;
    }
  }
  return bestCar;
}

function togglePlayerDriveCar() {
  if (!playerState.mesh || isRidingFerris) return;

  if (playerState.drivingCar) {
    const car = playerState.drivingCar;
    car.isPlayerDriven = false;
    car.manualDrive = false;
    playerState.drivingCar = null;

    const candidateOffsets = [
      new THREE.Vector3(-1.8, 0, 0),
      new THREE.Vector3(1.8, 0, 0),
      new THREE.Vector3(0, 0, -2.0),
      new THREE.Vector3(0, 0, 0)
    ];
    let exitPos = car.mesh.position.clone();
    for (let i = 0; i < candidateOffsets.length; i++) {
      const off = candidateOffsets[i].clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), car.mesh.rotation.y);
      const tx = car.mesh.position.x + off.x;
      const tz = car.mesh.position.z + off.z;
      if (isOnWalkableSurface(tx, tz, 0.35)) {
        exitPos = new THREE.Vector3(tx, playerState.baseY, tz);
        break;
      }
    }

    playerState.mesh.visible = true;
    playerState.mesh.position.copy(exitPos);
    playerState.mesh.lookAt(car.mesh.position.x, playerState.baseY, car.mesh.position.z);
    updateCameraFromAngles();
    updateHud();
    return;
  }

  const nearbyCar = findNearestConvertible(playerState.mesh.position, 3.6);
  if (nearbyCar) {
    nearbyCar.isPlayerDriven = true;
    nearbyCar.manualDrive = true;
    playerState.drivingCar = nearbyCar;
    playerState.mesh.visible = false;
    updateCameraFromAngles();
    updateHud();
  }
}

function createHud() {
  if (hudEl && hudEl.parentNode) hudEl.parentNode.removeChild(hudEl);
  hudEl = document.createElement('div');
  hudEl.style.position = 'fixed';
  hudEl.style.top = '14px';
  hudEl.style.left = '14px';
  hudEl.style.background = 'rgba(15, 23, 42, 0.78)';
  hudEl.style.color = '#f8fafc';
  hudEl.style.padding = '10px 14px';
  hudEl.style.borderRadius = '10px';
  hudEl.style.fontFamily = 'sans-serif';
  hudEl.style.fontSize = '14px';
  hudEl.style.pointerEvents = 'none';
  hudEl.style.zIndex = '20';
  updateHud();
  document.body.appendChild(hudEl);
}

function updateHud() {
  if (!hudEl) return;
  const driveStatus = isRidingFerris
    ? '<span style="color:#c084fc;">搭乘摩天輪中（按 F 下車）</span>'
    : playerState.drivingCar
    ? '<span style="color:#4ade80;">駕駛敞篷跑車中（按 Y 下車）</span>'
    : '步行中（近摩天輪按 <b>F</b> ｜ 跑車按 <b>Y</b>）';
  const viewModeText = isFirstPerson ? '第一人稱視角（滑鼠轉向中，ESC/I 退出）' : '斜俯視視角';
  hudEl.innerHTML =
    `<div><b>金幣：</b>${score} 元 ｜ <b>生命：</b>${playerHp} ｜ <b>集章：</b>${stampedPlatforms.size} / ${platforms.length} ｜ ${driveStatus}</div>` +
    `<div style="margin-top:4px;font-size:12px;color:#fde047;">WASD移動 ｜ <b>M</b> 搭高空捷運（5元可選站）｜ <b>F</b> 摩天輪＆煙火 ｜ 天安門抗議賺金幣（避開軍人與坦克！）｜ <b>I</b> 視角：${viewModeText} ｜ <b>N</b> 日夜：${isNightMode ? '夜晚' : '白天'}</div>`;
}

function createPlayerCharacter(x, y, z) {
  const pGroup = new THREE.Group();
  pGroup.position.set(x, y, z);

  const limbs = attachLimbs(pGroup, {
    legColor: 0x0f172a,
    armColor: 0xfdba74,
    bodyY: 0.75,
    legH: 0.48,
    armH: 0.42
  });

  const torso = makeBox(0.44, 0.54, 0.26, 0x0284c7);
  torso.position.y = 0.75;
  pGroup.add(torso);

  const head = makeBall(0.22, 0, 0xfdba74);
  head.position.y = 1.22;
  pGroup.add(head);

  const cap = makeBall(0.26, 0, C.orange);
  cap.position.set(0, 1.28, 0);
  pGroup.add(cap);

  scene.add(pGroup);

  playerState.mesh = pGroup;
  playerState.leftLeg = limbs.leftLeg;
  playerState.rightLeg = limbs.rightLeg;
  playerState.leftArm = limbs.leftArm;
  playerState.rightArm = limbs.rightArm;
  playerState.baseY = y;
}

function isKeyDown(codeName, keyLower, keyUpper) {
  return pressedKeys.has(codeName) || pressedKeys.has(keyLower) || pressedKeys.has(keyUpper);
}

function computeMovementVector(inX, inZ) {
  if (isFirstPerson) {
    const fwdX = Math.sin(fpYaw);
    const fwdZ = Math.cos(fpYaw);
    const rightX = Math.sin(fpYaw - Math.PI / 2);
    const rightZ = Math.cos(fpYaw - Math.PI / 2);
    const forwardAmount = -inZ;
    const wx = fwdX * forwardAmount + rightX * inX;
    const wz = fwdZ * forwardAmount + rightZ * inX;
    return new THREE.Vector3(wx, 0, wz).normalize();
  }
  return new THREE.Vector3(inX, 0, inZ).normalize();
}

function checkTiananmenEvents(dtSeconds) {
  if (!playerState.mesh) return;
  if (metroPassengers.some((mp) => mp.kind === 'player') || isRidingFerris) return;

  if (hurtCooldown > 0) hurtCooldown = Math.max(0, hurtCooldown - dtSeconds);
  if (protestCoinCooldown > 0) protestCoinCooldown = Math.max(0, protestCoinCooldown - dtSeconds);

  const px = playerState.mesh.position.x;
  const pz = playerState.mesh.position.z;

  const inTiananmen =
    px >= TIANANMEN_BOUNDS.minX - 1 &&
    px <= TIANANMEN_BOUNDS.maxX + 1 &&
    pz >= TIANANMEN_BOUNDS.minZ - 1 &&
    pz <= TIANANMEN_BOUNDS.maxZ + 1;

  if (inTiananmen && protestCoinCooldown <= 0) {
    const nearProtestor = walkers.find(
      (w) => !w.isSoldier && !w.knockedDown && Math.hypot(w.mesh.position.x - px, w.mesh.position.z - pz) < 3.2
    );
    if (nearProtestor) {
      score += 5;
      protestCoinCooldown = 1.4;
      updateHud();
      showBanner('參加天安門抗議活動，獲得 +5 元金幣！', '#16a34a');
    }
  }

  if (hurtCooldown <= 0) {
    for (let i = 0; i < movingAgents.length; i++) {
      const ag = movingAgents[i];
      const isDanger = ag.isSoldier || ag.type === 'tank';
      if (!isDanger) continue;
      const hitRadius = ag.type === 'tank' ? 2.0 : 1.15;
      const dist = Math.hypot(ag.mesh.position.x - px, ag.mesh.position.z - pz);
      if (dist < hitRadius) {
        const dmg = ag.type === 'tank' ? 30 : 18;
        playerHp = Math.max(0, playerHp - dmg);
        score = Math.max(0, score - 5);
        hurtCooldown = 1.5;
        showBanner(
          ag.type === 'tank'
            ? `被坦克車撞傷！生命 -${dmg}，金幣 -5！`
            : `被武裝軍人打傷！生命 -${dmg}，金幣 -5！`,
          '#dc2626'
        );

        if (playerHp <= 0) {
          playerHp = 100;
          if (playerState.drivingCar) {
            playerState.drivingCar.isPlayerDriven = false;
            playerState.drivingCar.manualDrive = false;
            playerState.drivingCar = null;
            playerState.mesh.visible = true;
          }
          playerState.mesh.position.set(-16, playerState.baseY, 7);
          showBanner('體力耗盡，已送回系館恢復生命（100）！', '#f59e0b');
        }
        updateHud();
        break;
      }
    }
  }
}

function updatePlayerMovement(dtSeconds) {
  if (!playerState.mesh) return;
  if (metroPassengers.some((mp) => mp.kind === 'player') || isRidingFerris) return;

  const frameScale = clamp(dtSeconds * 60, 0.4, 2.2);

  let moveX = 0;
  let moveZ = 0;
  if (isKeyDown('KeyW', 'w', 'W') || isKeyDown('ArrowUp', 'ArrowUp', 'ArrowUp')) moveZ -= 1;
  if (isKeyDown('KeyS', 's', 'S') || isKeyDown('ArrowDown', 'ArrowDown', 'ArrowDown')) moveZ += 1;
  if (isKeyDown('KeyA', 'a', 'A') || isKeyDown('ArrowLeft', 'ArrowLeft', 'ArrowLeft')) moveX -= 1;
  if (isKeyDown('KeyD', 'd', 'D') || isKeyDown('ArrowRight', 'ArrowRight', 'ArrowRight')) moveX += 1;

  if (playerState.drivingCar) {
    const car = playerState.drivingCar;
    if (moveX !== 0 || moveZ !== 0) {
      const dir = computeMovementVector(moveX, moveZ);
      const stepDist = playerState.driveSpeed * frameScale;
      const nx = car.mesh.position.x + dir.x * stepDist;
      const nz = car.mesh.position.z + dir.z * stepDist;
      if (isOnWalkableSurface(nx, nz, 0.5)) {
        car.mesh.position.x = nx;
        car.mesh.position.z = nz;
        const lookPt = new THREE.Vector3(nx + dir.x, car.baseY, nz + dir.z);
        car.mesh.lookAt(lookPt);
        if (car.wheels && car.wheels.length > 0) {
          car.wheels.forEach((w) => {
            w.rotation.x += stepDist * 2.2;
          });
        }
      }
    }
    playerState.mesh.position.copy(car.mesh.position);
    if (isFirstPerson) updateCameraFromAngles();
    checkTiananmenEvents(dtSeconds);
    return;
  }

  if (moveX !== 0 || moveZ !== 0) {
    const dir = computeMovementVector(moveX, moveZ);
    const stepDist = playerState.walkSpeed * frameScale;
    const nx = playerState.mesh.position.x + dir.x * stepDist;
    const nz = playerState.mesh.position.z + dir.z * stepDist;
    if (isOnWalkableSurface(nx, nz, 0.35)) {
      playerState.mesh.position.x = nx;
      playerState.mesh.position.z = nz;
      playerState.mesh.lookAt(nx + dir.x, playerState.baseY, nz + dir.z);
      playerState.animPhase += 0.26 * frameScale;
      if (playerState.leftLeg) playerState.leftLeg.rotation.x = Math.sin(playerState.animPhase) * 0.65;
      if (playerState.rightLeg) playerState.rightLeg.rotation.x = -Math.sin(playerState.animPhase) * 0.65;
      if (playerState.leftArm) playerState.leftArm.rotation.x = -Math.sin(playerState.animPhase) * 0.55;
      if (playerState.rightArm) playerState.rightArm.rotation.x = Math.sin(playerState.animPhase) * 0.55;
    }
  } else {
    if (playerState.leftLeg) playerState.leftLeg.rotation.x = 0;
    if (playerState.rightLeg) playerState.rightLeg.rotation.x = 0;
    if (playerState.leftArm) playerState.leftArm.rotation.x = 0;
    if (playerState.rightArm) playerState.rightArm.rotation.x = 0;
  }

  if (isFirstPerson) updateCameraFromAngles();
  checkTiananmenEvents(dtSeconds);

  coins.forEach((coin) => {
    if (coin.collected) return;
    if (Math.hypot(playerState.mesh.position.x - coin.mesh.position.x, playerState.mesh.position.z - coin.mesh.position.z) < 1.3) {
      coin.collected = true;
      coin.mesh.visible = false;
      score += 10;
      updateHud();
    }
  });

  stampPoints.forEach((sp) => {
    if (stampedPlatforms.has(sp.name)) return;
    if (Math.hypot(playerState.mesh.position.x - sp.stampGroup.position.x, playerState.mesh.position.z - sp.stampGroup.position.z) < 1.5) {
      stampedPlatforms.add(sp.name);
      sp.marker.material.color.setHex(0x22c55e);
      updateHud();
    }
  });
}

function createTiananmen(x, y, z, rotationY = 0) {
  const gateGroup = new THREE.Group();
  gateGroup.position.set(x, y, z);
  gateGroup.rotation.y = rotationY;

  const basePlinth = makeBox(9.6, 0.4, 3.6, 0xf8fafc);
  basePlinth.position.y = 0.2;
  gateGroup.add(basePlinth);

  const lowerWall = makeBox(9.0, 2.6, 3.0, 0xb91c1c);
  lowerWall.position.y = 1.7;
  gateGroup.add(lowerWall);

  [-3.0, -1.5, 0, 1.5, 3.0].forEach((doorX, idx) => {
    const doorW = idx === 2 ? 0.85 : 0.65;
    const doorH = idx === 2 ? 1.55 : 1.3;
    const doorBox = makeBox(doorW, doorH, 3.08, 0x1e1b18);
    doorBox.position.set(doorX, 0.4 + doorH / 2, 0);
    gateGroup.add(doorBox);

    const archTop = makeCyl(doorW / 2, doorW / 2, 3.08, 8, 0x1e1b18);
    archTop.rotation.x = Math.PI / 2;
    archTop.position.set(doorX, 0.4 + doorH, 0);
    gateGroup.add(archTop);
  });

  const frontRail = makeBox(9.2, 0.35, 0.18, 0xf8fafc);
  frontRail.position.set(0, 3.15, 1.45);
  gateGroup.add(frontRail);
  const backRail = makeBox(9.2, 0.35, 0.18, 0xf8fafc);
  backRail.position.set(0, 3.15, -1.45);
  gateGroup.add(backRail);

  const upperHall = makeBox(6.8, 1.45, 2.0, 0xb91c1c);
  upperHall.position.set(0, 3.72, 0);
  gateGroup.add(upperHall);
  for (let px = -3.2; px <= 3.2; px += 0.8) {
    const pillar = makeCyl(0.11, 0.11, 1.45, 6, 0xb91c1c);
    pillar.position.set(px, 3.72, 1.05);
    gateGroup.add(pillar);
  }

  const lowerRoof = makeBox(8.2, 0.32, 2.8, 0xeab308);
  lowerRoof.position.set(0, 4.55, 0);
  gateGroup.add(lowerRoof);

  const upperRoofGeo = new THREE.ConeGeometry(4.8, 1.35, 4);
  upperRoofGeo.rotateY(Math.PI / 4);
  const upperRoofMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4, flatShading: true });
  const upperRoof = new THREE.Mesh(upperRoofGeo, upperRoofMat);
  upperRoof.scale.set(1.25, 1.0, 0.52);
  upperRoof.position.set(0, 5.35, 0);
  upperRoof.castShadow = true;
  upperRoof.receiveShadow = true;
  gateGroup.add(upperRoof);

  const roofRidge = makeBox(4.2, 0.22, 0.28, 0xeab308);
  roofRidge.position.set(0, 5.95, 0);
  gateGroup.add(roofRidge);

  scene.add(gateGroup);
  return gateGroup;
}

function createIslandProtestor(x, y, z, shirtCol = 0xffffff, headbandCol = 0xef4444) {
  const g = new THREE.Group();
  const startX = clamp(x, TIANANMEN_BOUNDS.minX, TIANANMEN_BOUNDS.maxX);
  const startZ = clamp(z, TIANANMEN_BOUNDS.minZ, TIANANMEN_BOUNDS.maxZ);
  g.position.set(startX, y, startZ);

  const limbs = attachLimbs(g, { legColor: 0x1e293b, armColor: 0xfdba74, bodyY: 0.72, legH: 0.46, armH: 0.4 });

  const torso = makeBox(0.42, 0.5, 0.24, shirtCol);
  torso.position.y = 0.72;
  g.add(torso);

  const bag = makeBox(0.32, 0.36, 0.14, 0x2563eb);
  bag.position.set(0, 0.74, -0.18);
  g.add(bag);

  const head = makeBall(0.22, 0, 0xfdba74);
  head.position.y = 1.2;
  g.add(head);

  const band = makeBox(0.48, 0.08, 0.48, headbandCol);
  band.position.y = 1.26;
  g.add(band);

  const pole = makeCyl(0.03, 0.03, 0.75, 6, 0x475569);
  pole.position.set(0.28, 1.38, 0.12);
  g.add(pole);
  const sign = makeBox(0.55, 0.34, 0.06, 0xfef08a);
  sign.position.set(0.28, 1.78, 0.12);
  g.add(sign);

  scene.add(g);

  const agentObj = {
    mesh: g,
    type: 'walker',
    isSoldier: false,
    baseY: y,
    waypoints: [new THREE.Vector3(startX, y, startZ), randomTiananmenPoint(y)],
    currentTargetIndex: 1,
    direction: 1,
    loopClosed: false,
    confinedToIsland: true,
    speed: 0.02 + Math.random() * 0.008,
    animPhase: Math.random() * Math.PI * 2,
    leftLeg: limbs.leftLeg,
    rightLeg: limbs.rightLeg,
    leftArm: limbs.leftArm,
    rightArm: limbs.rightArm,
    wheels: [],
    turretGroup: null,
    dogMesh: null,
    knockedDown: false,
    knockdownTimer: 0,
    manualDrive: false,
    isPlayerDriven: false
  };

  movingAgents.push(agentObj);
  walkers.push(agentObj);
  return agentObj;
}

function createIslandSoldier(x, y, z, rotY = 0) {
  const g = new THREE.Group();
  const startX = clamp(x, TIANANMEN_BOUNDS.minX, TIANANMEN_BOUNDS.maxX);
  const startZ = clamp(z, TIANANMEN_BOUNDS.minZ, TIANANMEN_BOUNDS.maxZ);
  g.position.set(startX, y, startZ);
  g.rotation.y = rotY;

  const limbs = attachLimbs(g, { legColor: 0x14532d, armColor: 0x365314, bodyY: 0.74, legH: 0.46, armH: 0.42 });

  const torso = makeBox(0.44, 0.52, 0.26, 0x365314);
  torso.position.y = 0.74;
  g.add(torso);

  const vest = makeBox(0.48, 0.34, 0.3, 0x1e293b);
  vest.position.y = 0.78;
  g.add(vest);

  const head = makeBall(0.21, 0, 0xfdba74);
  head.position.y = 1.2;
  g.add(head);

  const helmet = makeBall(0.26, 0, 0x1e293b);
  helmet.position.y = 1.26;
  g.add(helmet);

  const rifle = makeBox(0.08, 0.12, 0.85, 0x0f172a);
  rifle.position.set(0.24, 0.8, 0.35);
  g.add(rifle);

  scene.add(g);

  const agentObj = {
    mesh: g,
    type: 'walker',
    isSoldier: true,
    baseY: y,
    waypoints: [new THREE.Vector3(startX, y, startZ), randomTiananmenPoint(y)],
    currentTargetIndex: 1,
    direction: 1,
    loopClosed: false,
    confinedToIsland: true,
    speed: 0.018 + Math.random() * 0.006,
    animPhase: Math.random() * Math.PI * 2,
    leftLeg: limbs.leftLeg,
    rightLeg: limbs.rightLeg,
    leftArm: limbs.leftArm,
    rightArm: limbs.rightArm,
    wheels: [],
    turretGroup: null,
    dogMesh: null,
    knockedDown: false,
    knockdownTimer: 0,
    manualDrive: false,
    isPlayerDriven: false
  };

  movingAgents.push(agentObj);
  walkers.push(agentObj);
  return agentObj;
}

function createDogWalker(waypoints, speed = 0.026) {
  const g = new THREE.Group();
  g.position.copy(waypoints[0]);

  const limbs = attachLimbs(g, { legColor: 0x1e293b, armColor: 0xfdba74, bodyY: 0.75, legH: 0.48, armH: 0.42 });

  const torso = makeBox(0.42, 0.52, 0.25, C.orange);
  torso.position.y = 0.75;
  g.add(torso);

  const head = makeBall(0.22, 0, 0xfdba74);
  head.position.y = 1.22;
  g.add(head);

  const dog = new THREE.Group();
  const dogBody = makeBox(0.32, 0.26, 0.58, 0xd97706);
  dogBody.position.y = 0.28;
  dog.add(dogBody);
  const dogHead = makeBall(0.18, 0, 0xb45309);
  dogHead.position.set(0, 0.46, 0.34);
  dog.add(dogHead);
  const tail = makeBox(0.08, 0.24, 0.08, 0x92400e);
  tail.position.set(0, 0.42, -0.32);
  dog.add(tail);
  dog.position.set(waypoints[0].x + 0.5, waypoints[0].y, waypoints[0].z + 0.4);

  scene.add(g);
  scene.add(dog);

  const agentObj = {
    mesh: g,
    type: 'walker',
    isSoldier: false,
    baseY: waypoints[0].y,
    waypoints: waypoints,
    currentTargetIndex: 1,
    direction: 1,
    loopClosed: true,
    confinedToIsland: false,
    speed: speed,
    animPhase: Math.random() * Math.PI * 2,
    leftLeg: limbs.leftLeg,
    rightLeg: limbs.rightLeg,
    leftArm: limbs.leftArm,
    rightArm: limbs.rightArm,
    wheels: [],
    turretGroup: null,
    dogMesh: dog,
    knockedDown: false,
    knockdownTimer: 0,
    manualDrive: false,
    isPlayerDriven: false
  };

  movingAgents.push(agentObj);
  walkers.push(agentObj);
  return agentObj;
}

function trashCan(x, y, z, scale = 1.0) {
  const canGroup = new THREE.Group();
  canGroup.position.set(x, y, z);
  canGroup.scale.set(scale, scale, scale);
  const body = makeCyl(0.46, 0.38, 1.05, 8, C.orange);
  body.position.y = 0.525;
  canGroup.add(body);
  [-0.46, 0.46].forEach((sideX) => {
    const handle = makeBox(0.08, 0.14, 0.24, 0x334155);
    handle.position.set(sideX, 0.85, 0);
    canGroup.add(handle);
  });
  const lid = makeCyl(0.5, 0.5, 0.12, 8, 0x1e293b);
  lid.position.y = 1.1;
  canGroup.add(lid);
  const knob = makeBall(0.11, 0, 0xfacc15);
  knob.position.y = 1.24;
  canGroup.add(knob);
  scene.add(canGroup);
  return canGroup;
}

function makeChibi(x, y, z, options = {}) {
  const shirtColor = options.shirtColor || 0x3b82f6;
  const hasRedHelmet = Boolean(options.redHelmet);
  const chibi = new THREE.Group();
  chibi.position.set(x, y, z);
  attachLimbs(chibi, { legColor: 0x1e293b, armColor: shirtColor, bodyY: 0.66, legH: 0.42, armH: 0.36 });
  const body = makeBox(0.42, 0.48, 0.24, shirtColor);
  body.position.y = 0.66;
  chibi.add(body);
  const head = makeBall(0.24, 0, 0xfdba74);
  head.position.y = 1.12;
  chibi.add(head);
  if (hasRedHelmet) {
    const helmet = makeBall(0.28, 0, 0xef4444);
    helmet.position.set(0, 1.18, 0);
    chibi.add(helmet);
    const brim = makeBox(0.34, 0.05, 0.18, 0xdc2626);
    brim.position.set(0, 1.12, 0.22);
    chibi.add(brim);
  }
  scene.add(chibi);
  return chibi;
}

function bridge(startPos, endPos, width = 3.6) {
  const bGroup = new THREE.Group();
  const len = startPos.distanceTo(endPos);
  const mid = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);
  bGroup.position.copy(mid);
  bGroup.lookAt(endPos);
  const deck = makeBox(width, 0.25, len + 0.6, 0x92400e, false, 0.85);
  bGroup.add(deck);
  const railX = width / 2 - 0.15;
  [-1, 1].forEach((side) => {
    const topRail = makeBox(0.14, 0.14, len + 0.4, C.yellow, false, 0.4);
    topRail.position.set(side * railX, 0.95, 0);
    bGroup.add(topRail);
    const posts = Math.max(3, Math.floor(len / 1.5) + 1);
    for (let i = 0; i < posts; i++) {
      const zPos = -len / 2 + (len / (posts - 1)) * i;
      const post = makeCyl(0.06, 0.06, 0.95, 8, C.yellow, false, 0.4);
      post.position.set(side * railX, 0.475, zPos);
      bGroup.add(post);
    }
  });
  scene.add(bGroup);
  bridges.push({ start: startPos.clone(), end: endPos.clone(), width });
  return bGroup;
}

function addPlatform(name, x, z, w, d, stripeTex) {
  const h = 1.6;
  const sideMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 });
  const topMat = new THREE.MeshStandardMaterial({ color: C.platformTop, roughness: 0.8 });
  const botMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
  const mats = [sideMat, sideMat, topMat, botMat, sideMat, sideMat];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  mesh.position.set(x, h / 2 - 0.4, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const stampGroup = new THREE.Group();
  stampGroup.position.set(x + w * 0.25, 1.2, z + d * 0.25);
  const pad = makeCyl(0.75, 0.85, 0.14, 12, C.orange);
  pad.position.y = 0.07;
  stampGroup.add(pad);
  const marker = makeBall(0.28, 0, C.yellow);
  marker.position.y = 0.85;
  stampGroup.add(marker);
  scene.add(stampGroup);
  const pObj = { name, x, z, w, d, topY: 1.2, mesh, stampGroup, marker };
  platforms.push(pObj);
  stampPoints.push(pObj);
  return pObj;
}

function createLowPolyTree(x, y, z, colorType, scale = 1.0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.set(scale, scale, scale);
  const trunk = makeCyl(0.22, 0.35, 1.8, 7, 0x78350f, true, 0.9);
  trunk.position.y = 0.9;
  g.add(trunk);
  let palette;
  if (colorType === 'purple') {
    palette = [0x9333ea, 0xa855f7, 0xc084fc];
  } else if (colorType === 'orange') {
    palette = [C.orange, C.orange, C.orange];
  } else {
    palette = [0x16a34a, 0x22c55e, 0x4ade80];
  }
  const specs = [
    { r: 1.15, pos: [0, 2.3, 0], col: palette[0] },
    { r: 0.85, pos: [0.65, 1.9, 0.45], col: palette[1] },
    { r: 0.7, pos: [-0.6, 2.05, -0.4], col: palette[2] }
  ];
  specs.forEach((s) => {
    const leaf = makeBall(s.r, 0, s.col, true, 0.75);
    leaf.position.set(s.pos[0], s.pos[1], s.pos[2]);
    leaf.rotation.set(Math.random(), Math.random(), Math.random());
    g.add(leaf);
  });
  scene.add(g);
  return g;
}

function createBench(x, y, z, rotY = 0) {
  const b = new THREE.Group();
  b.position.set(x, y, z);
  b.rotation.y = rotY;
  const seat = makeBox(2.2, 0.12, 0.75, C.orange, true, 0.8);
  seat.position.set(0, 0.45, 0);
  b.add(seat);
  const back = makeBox(2.2, 0.55, 0.12, C.orange, true, 0.8);
  back.position.set(0, 0.82, -0.32);
  back.rotation.x = -0.15;
  b.add(back);
  [-0.85, 0.85].forEach((lx) => {
    const leg = makeBox(0.14, 0.45, 0.65, 0x334155, true, 0.5);
    leg.position.set(lx, 0.225, 0);
    b.add(leg);
  });
  scene.add(b);
  return b;
}

function createStreetLamp(x, y, z) {
  const lamp = new THREE.Group();
  lamp.position.set(x, y, z);
  const base = makeCyl(0.22, 0.3, 0.4, 8, 0x1e293b);
  base.position.y = 0.2;
  lamp.add(base);
  const pole = makeCyl(0.08, 0.12, 3.4, 8, 0x1e293b);
  pole.position.y = 1.9;
  lamp.add(pole);
  const cap = makeBox(0.55, 0.12, 0.55, C.orange);
  cap.position.y = 3.85;
  lamp.add(cap);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.2,
    roughness: 0.2
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
  bulb.position.y = 3.62;
  lamp.add(bulb);
  lampHeads.push({ cap, bulb, bulbMat });
  scene.add(lamp);
  return lamp;
}

function buildCampusLandmarks() {
  const deptGroup = new THREE.Group();
  deptGroup.position.set(-22, 1.2, -4);
  const deptBody = makeBox(5.6, 3.4, 3.2, 0xf1f5f9);
  deptBody.position.y = 1.7;
  deptGroup.add(deptBody);
  const deptRoof = makeBox(6.0, 0.45, 3.6, C.orange);
  deptRoof.position.y = 3.6;
  deptGroup.add(deptRoof);
  scene.add(deptGroup);

  const libGroup = new THREE.Group();
  libGroup.position.set(13, 1.2, 17);
  const libBase = makeBox(5.2, 2.4, 3.6, 0xe2e8f0);
  libBase.position.y = 1.2;
  libGroup.add(libBase);
  const libTop = makeBox(3.6, 1.6, 2.6, 0xcbd5e1);
  libTop.position.y = 3.2;
  libGroup.add(libTop);
  scene.add(libGroup);

  const trackGroup = new THREE.Group();
  trackGroup.position.set(14, 1.2, -16);
  const track = makeCyl(6.2, 6.2, 0.12, 16, C.orange);
  track.position.y = 0.06;
  track.scale.set(1.25, 1, 0.9);
  trackGroup.add(track);
  const field = makeCyl(4.4, 4.4, 0.16, 16, 0x22c55e);
  field.position.y = 0.08;
  field.scale.set(1.25, 1, 0.9);
  trackGroup.add(field);
  scene.add(trackGroup);

  const marketGroup = new THREE.Group();
  marketGroup.position.set(42, 1.2, 8);
  const canopy = makeBox(5.8, 0.25, 4.2, C.orange);
  canopy.position.y = 2.4;
  marketGroup.add(canopy);
  [
    [-2.4, -1.7],
    [2.4, -1.7],
    [-2.4, 1.7],
    [2.4, 1.7]
  ].forEach(([px, pz]) => {
    const p = makeCyl(0.1, 0.1, 2.3, 6, 0x475569);
    p.position.set(px, 1.15, pz);
    marketGroup.add(p);
  });
  scene.add(marketGroup);
}

function createCoin(x, y, z) {
  const coinGroup = new THREE.Group();
  coinGroup.position.set(x, y + 0.7, z);
  const coinMesh = makeCyl(0.42, 0.42, 0.12, 12, 0xfacc15, false, 0.3);
  coinMesh.rotation.x = Math.PI / 2;
  coinGroup.add(coinMesh);
  scene.add(coinGroup);
  coins.push({
    mesh: coinGroup,
    baseY: y + 0.7,
    phase: Math.random() * Math.PI * 2,
    collected: false
  });
}

function createAirplane() {
  airplaneGroup = new THREE.Group();
  const fuse = makeCyl(0.55, 0.3, 3.4, 8, 0xf8fafc);
  fuse.rotation.x = Math.PI / 2;
  airplaneGroup.add(fuse);
  const nose = makeBall(0.54, 0, C.orange);
  nose.position.set(0, 0, 1.75);
  airplaneGroup.add(nose);
  const wing = makeBox(5.2, 0.14, 0.95, C.orange);
  wing.position.set(0, 0.15, 0.35);
  airplaneGroup.add(wing);
  const cabin = makeBox(0.65, 0.45, 0.9, 0x38bdf8);
  cabin.position.set(0, 0.55, 0.2);
  airplaneGroup.add(cabin);
  const tailH = makeBox(1.8, 0.1, 0.5, C.orange);
  tailH.position.set(0, 0.1, -1.55);
  airplaneGroup.add(tailH);
  const tailV = makeBox(0.12, 0.85, 0.55, C.orange);
  tailV.position.set(0, 0.45, -1.55);
  airplaneGroup.add(tailV);
  airplanePropeller = new THREE.Group();
  airplanePropeller.position.set(0, 0, 2.28);
  const blade = makeBox(1.6, 0.14, 0.06, 0x1e293b);
  airplanePropeller.add(blade);
  airplaneGroup.add(airplanePropeller);
  airplaneGroup.position.set(0, 15, 0);
  scene.add(airplaneGroup);
}

function updateAirplane() {
  if (!airplaneGroup) return;
  airplaneAngle += 0.012;
  const rx = 34;
  const rz = 26;
  const x = lookAtTarget.x + Math.cos(airplaneAngle) * rx;
  const z = lookAtTarget.z + Math.sin(airplaneAngle) * rz;
  const y = 14.5 + Math.sin(airplaneAngle * 2) * 1.2;
  airplaneGroup.position.set(x, y, z);
  const na = airplaneAngle + 0.05;
  const nx = lookAtTarget.x + Math.cos(na) * rx;
  const nz = lookAtTarget.z + Math.sin(na) * rz;
  const ny = 14.5 + Math.sin(na * 2) * 1.2;
  airplaneGroup.lookAt(nx, ny, nz);
  airplaneGroup.rotateZ(-0.28);
  if (airplanePropeller) {
    airplanePropeller.rotation.z += 0.45;
  }
}

function createMovingAgent(type, waypoints, speed, mainColor, loopClosed = false, confinedToIsland = false) {
  const group = new THREE.Group();
  group.position.copy(waypoints[0]);
  if (confinedToIsland) {
    group.position.x = clamp(group.position.x, TIANANMEN_BOUNDS.minX, TIANANMEN_BOUNDS.maxX);
    group.position.z = clamp(group.position.z, TIANANMEN_BOUNDS.minZ, TIANANMEN_BOUNDS.maxZ);
  }
  let leftLeg, rightLeg, leftArm, rightArm, turretGroup;
  const wheels = [];

  if (type === 'convertible') {
    const chassis = makeBox(1.48, 0.36, 2.65, mainColor, true, 0.35);
    chassis.position.set(0, 0.42, 0);
    group.add(chassis);

    const cockpitFloor = makeBox(1.16, 0.14, 1.15, 0x1e293b);
    cockpitFloor.position.set(0, 0.62, -0.05);
    group.add(cockpitFloor);

    const windshield = makeBox(1.18, 0.34, 0.08, 0xbae6fd, false, 0.15);
    windshield.position.set(0, 0.78, 0.52);
    windshield.rotation.x = -0.35;
    group.add(windshield);

    const steering = makeBox(0.34, 0.06, 0.08, 0x0f172a);
    steering.position.set(-0.32, 0.76, 0.32);
    group.add(steering);

    const spoiler = makeBox(1.52, 0.1, 0.32, 0x0f172a);
    spoiler.position.set(0, 0.85, -1.15);
    group.add(spoiler);

    [
      [-0.78, 0.32, 0.85],
      [0.78, 0.32, 0.85],
      [-0.78, 0.32, -0.85],
      [0.78, 0.32, -0.85]
    ].forEach(([wx, wy, wz]) => {
      const wheel = makeCyl(0.32, 0.32, 0.24, 12, 0x0f172a);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, wy, wz);
      group.add(wheel);
      wheels.push(wheel);
    });
  } else if (type === 'tank') {
    const hull = makeBox(1.5, 0.55, 2.4, mainColor);
    hull.position.set(0, 0.52, 0);
    group.add(hull);
    [-0.85, 0.85].forEach((sx) => {
      const track = makeBox(0.32, 0.45, 2.55, 0x1e293b);
      track.position.set(sx, 0.3, 0);
      group.add(track);
      [-0.85, -0.28, 0.28, 0.85].forEach((wz) => {
        const rw = makeCyl(0.2, 0.2, 0.36, 8, 0x475569);
        rw.rotation.z = Math.PI / 2;
        rw.position.set(sx, 0.24, wz);
        group.add(rw);
        wheels.push(rw);
      });
    });
    turretGroup = new THREE.Group();
    turretGroup.position.set(0, 0.82, -0.1);
    const tBox = makeBox(1.05, 0.48, 1.25, mainColor);
    tBox.position.y = 0.24;
    turretGroup.add(tBox);
    const barrel = makeCyl(0.08, 0.11, 1.85, 8, 0x1e293b);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.26, 1.35);
    turretGroup.add(barrel);
    group.add(turretGroup);
  } else {
    const isMoto = type === 'moto';
    const torso = makeBox(0.42, 0.55, 0.26, mainColor);
    torso.position.y = type === 'cyclist' || isMoto ? 1.05 : 0.85;
    if (type === 'cyclist' || isMoto) torso.rotation.x = 0.25;
    group.add(torso);
    const head = makeBall(0.22, 0, 0xfdba74);
    head.position.set(0, type === 'cyclist' || isMoto ? 1.52 : 1.32, type === 'cyclist' || isMoto ? 0.12 : 0);
    group.add(head);

    if (type === 'walker') {
      const limbs = attachLimbs(group, { legColor: 0x1e293b, armColor: 0xfdba74, bodyY: 0.85, legH: 0.52, armH: 0.44 });
      leftLeg = limbs.leftLeg;
      rightLeg = limbs.rightLeg;
      leftArm = limbs.leftArm;
      rightArm = limbs.rightArm;
    } else if (type === 'cyclist' || isMoto) {
      const limbs = attachLimbs(group, { legColor: 0x1e293b, armColor: 0xfdba74, bodyY: 1.02, legH: 0.42, armH: 0.36 });
      leftLeg = limbs.leftLeg;
      rightLeg = limbs.rightLeg;
      leftArm = limbs.leftArm;
      rightArm = limbs.rightArm;
      leftArm.rotation.x = -0.7;
      rightArm.rotation.x = -0.7;

      const frame = makeBox(isMoto ? 0.36 : 0.1, isMoto ? 0.34 : 0.12, isMoto ? 1.45 : 1.15, isMoto ? 0x1e293b : 0xef4444);
      frame.position.set(0, isMoto ? 0.56 : 0.55, 0);
      group.add(frame);

      if (isMoto) {
        const fairing = makeBox(0.42, 0.36, 0.42, 0xdc2626);
        fairing.position.set(0, 0.86, 0.52);
        group.add(fairing);
        const exhaust = makeCyl(0.06, 0.08, 0.9, 6, 0x94a3b8);
        exhaust.rotation.x = Math.PI / 2;
        exhaust.position.set(0.22, 0.42, -0.45);
        group.add(exhaust);
      }

      const wheelR = isMoto ? 0.38 : 0.32;
      const frontWheel = makeCyl(wheelR, wheelR, isMoto ? 0.16 : 0.1, 12, 0x0f172a);
      frontWheel.rotation.z = Math.PI / 2;
      frontWheel.position.set(0, wheelR, 0.58);
      group.add(frontWheel);
      wheels.push(frontWheel);

      const backWheel = makeCyl(wheelR, wheelR, isMoto ? 0.18 : 0.1, 12, 0x0f172a);
      backWheel.rotation.z = Math.PI / 2;
      backWheel.position.set(0, wheelR, -0.58);
      group.add(backWheel);
      wheels.push(backWheel);
    }
  }

  scene.add(group);

  const agentObj = {
    mesh: group,
    type: type,
    isSoldier: false,
    baseY: waypoints[0].y,
    waypoints: waypoints,
    currentTargetIndex: 1,
    direction: 1,
    loopClosed: loopClosed,
    confinedToIsland: confinedToIsland,
    speed: speed,
    animPhase: Math.random() * Math.PI * 2,
    leftLeg: leftLeg,
    rightLeg: rightLeg,
    leftArm: leftArm,
    rightArm: rightArm,
    wheels: wheels,
    turretGroup: turretGroup,
    dogMesh: null,
    knockedDown: false,
    knockdownTimer: 0,
    manualDrive: false,
    isPlayerDriven: false
  };

  movingAgents.push(agentObj);
  if (type === 'convertible') convertibleCars.push(agentObj);
  if (type === 'walker') walkers.push(agentObj);
  return agentObj;
}

function updateMovingAgents(dtSeconds) {
  const tanks = movingAgents.filter((a) => a.type === 'tank');

  movingAgents.forEach((person) => {
    if (person.type === 'tank' || person.isSoldier || person.knockedDown) return;
    tanks.forEach((tank) => {
      const dx = person.mesh.position.x - tank.mesh.position.x;
      const dz = person.mesh.position.z - tank.mesh.position.z;
      if (Math.hypot(dx, dz) < 1.55) {
        person.knockedDown = true;
        person.knockdownTimer = 30.0;
        person.mesh.rotation.z = Math.PI / 2;
        person.mesh.position.y = person.baseY + 0.25;
      }
    });
  });

  movingAgents.forEach((agent) => {
    if (agent.confinedToIsland) {
      agent.mesh.position.x = clamp(agent.mesh.position.x, TIANANMEN_BOUNDS.minX, TIANANMEN_BOUNDS.maxX);
      agent.mesh.position.z = clamp(agent.mesh.position.z, TIANANMEN_BOUNDS.minZ, TIANANMEN_BOUNDS.maxZ);
    } else if (metroPassengers.some((mp) => mp.kind === 'npc' && mp.agent === agent)) {
      return;
    }

    if (agent.manualDrive) return;

    if (agent.knockedDown) {
      agent.knockdownTimer -= dtSeconds;
      if (agent.knockdownTimer <= 0) {
        agent.knockedDown = false;
        agent.knockdownTimer = 0;
        agent.mesh.rotation.z = 0;
        agent.mesh.position.y = agent.baseY;
      }
      return;
    }

    const target = agent.waypoints[agent.currentTargetIndex];
    const diff = new THREE.Vector3().subVectors(target, agent.mesh.position);
    const dist = diff.length();

    if (dist < agent.speed * 1.5) {
      if (agent.confinedToIsland) {
        agent.waypoints[1] = randomTiananmenPoint(agent.baseY);
        agent.currentTargetIndex = 1;
      } else if (agent.loopClosed) {
        agent.currentTargetIndex = (agent.currentTargetIndex + 1) % agent.waypoints.length;
      } else {
        agent.currentTargetIndex += agent.direction;
        if (agent.currentTargetIndex >= agent.waypoints.length) {
          agent.direction = -1;
          agent.currentTargetIndex = agent.waypoints.length - 2;
        } else if (agent.currentTargetIndex < 0) {
          agent.direction = 1;
          agent.currentTargetIndex = 1;
        }
      }
    } else {
      const step = diff.clone().normalize().multiplyScalar(agent.speed);
      const nextX = agent.mesh.position.x + step.x;
      const nextZ = agent.mesh.position.z + step.z;

      if (agent.type !== 'tank' && !isOnWalkableSurface(nextX, nextZ)) {
        if (agent.confinedToIsland) {
          agent.waypoints[1] = randomTiananmenPoint(agent.baseY);
          agent.currentTargetIndex = 1;
        } else if (agent.loopClosed) {
          agent.currentTargetIndex = (agent.currentTargetIndex + 1) % agent.waypoints.length;
        } else {
          agent.direction *= -1;
          agent.currentTargetIndex = clamp(agent.currentTargetIndex + agent.direction, 0, agent.waypoints.length - 1);
        }
      } else {
        agent.mesh.position.add(step);
        agent.mesh.lookAt(target);
      }
    }

    if (agent.confinedToIsland) {
      let hitEdge = false;
      const clampedX = clamp(agent.mesh.position.x, TIANANMEN_BOUNDS.minX, TIANANMEN_BOUNDS.maxX);
      const clampedZ = clamp(agent.mesh.position.z, TIANANMEN_BOUNDS.minZ, TIANANMEN_BOUNDS.maxZ);
      if (clampedX !== agent.mesh.position.x || clampedZ !== agent.mesh.position.z) {
        hitEdge = true;
      }
      agent.mesh.position.x = clampedX;
      agent.mesh.position.z = clampedZ;
      if (hitEdge) {
        agent.waypoints[1] = randomTiananmenPoint(agent.baseY);
        agent.currentTargetIndex = 1;
      }
    }

    if (agent.dogMesh) {
      let dogX = agent.mesh.position.x + 0.55;
      let dogZ = agent.mesh.position.z + 0.35;
      if (!isOnWalkableSurface(dogX, dogZ, 0.25)) {
        dogX = agent.mesh.position.x;
        dogZ = agent.mesh.position.z;
      }
      agent.dogMesh.position.lerp(new THREE.Vector3(dogX, agent.baseY, dogZ), 0.12);
      agent.dogMesh.lookAt(agent.mesh.position.x + diff.x * 20, agent.baseY, agent.mesh.position.z + diff.z * 20);
    }

    agent.animPhase += agent.speed * 4.5;

    if (agent.type === 'walker') {
      if (agent.leftLeg && agent.rightLeg) {
        agent.leftLeg.rotation.x = Math.sin(agent.animPhase) * 0.6;
        agent.rightLeg.rotation.x = -Math.sin(agent.animPhase) * 0.6;
      }
      if (agent.leftArm && agent.rightArm) {
        agent.leftArm.rotation.x = -Math.sin(agent.animPhase) * 0.5;
        agent.rightArm.rotation.x = Math.sin(agent.animPhase) * 0.5;
      }
    } else if (agent.type === 'cyclist' || agent.type === 'moto' || agent.type === 'convertible') {
      if (agent.wheels && agent.wheels.length > 0) {
        agent.wheels.forEach((w) => {
          w.rotation.x += agent.speed * 3.5;
        });
      }
      if ((agent.type === 'cyclist' || agent.type === 'moto') && agent.leftLeg && agent.rightLeg) {
        agent.leftLeg.rotation.x = Math.sin(agent.animPhase * 1.4) * 0.25;
        agent.rightLeg.rotation.x = -Math.sin(agent.animPhase * 1.4) * 0.25;
      }
    } else if (agent.type === 'tank' && agent.turretGroup) {
      agent.turretGroup.rotation.y = Math.sin(agent.animPhase * 0.5) * 0.35;
    }

    coins.forEach((coin) => {
      if (coin.collected) return;
      if (Math.hypot(agent.mesh.position.x - coin.mesh.position.x, agent.mesh.position.z - coin.mesh.position.z) < 1.2) {
        coin.collected = true;
        coin.mesh.visible = false;
        score += 10;
        updateHud();
      }
    });

    stampPoints.forEach((sp) => {
      if (stampedPlatforms.has(sp.name)) return;
      if (Math.hypot(agent.mesh.position.x - sp.stampGroup.position.x, agent.mesh.position.z - sp.stampGroup.position.z) < 1.4) {
        stampedPlatforms.add(sp.name);
        sp.marker.material.color.setHex(0x22c55e);
        updateHud();
      }
    });
  });
}

function updateCoins() {
  coins.forEach((coin) => {
    if (coin.collected) return;
    coin.phase += 0.05;
    coin.mesh.rotation.y += 0.05;
    coin.mesh.position.y = coin.baseY + Math.sin(coin.phase) * 0.18;
  });
}

function toggleNightMode() {
  isNightMode = !isNightMode;
  const skyHex = isNightMode ? C.skyNight : C.skyDay;
  if (scene && scene.background) scene.background.setHex(skyHex);
  if (scene && scene.fog) {
    scene.fog.color.setHex(skyHex);
    scene.fog.density = isNightMode ? 0.012 : 0.008;
  }
  if (ambientLight) ambientLight.intensity = isNightMode ? 0.28 : 0.75;
  if (dirLight) dirLight.intensity = isNightMode ? 0.2 : 0.9;
  lampHeads.forEach((lh) => {
    lh.bulbMat.emissiveIntensity = isNightMode ? 2.8 : 0.25;
  });
  updateHud();
}

function setup() {
  try {
    noCanvas();

    if (typeof THREE === 'undefined') {
      showError('THREE 未載入，請檢查 index.html 的 three.min.js 路徑或網路連線');
      return;
    }

    lastFrameTime = performance.now();

    scene = new THREE.Scene();
    scene.background = new THREE.Color(C.skyDay);
    scene.fog = new THREE.FogExp2(C.skyDay, 0.008);

    const w = window.innerWidth || 800;
    const h = window.innerHeight || 600;

    camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 500);
    updateCameraFromAngles();

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.position = 'fixed';
    renderer.domElement.style.top = '0';
    renderer.domElement.style.left = '0';
    renderer.domElement.style.width = '100vw';
    renderer.domElement.style.height = '100vh';
    renderer.domElement.style.zIndex = '1';
    document.body.appendChild(renderer.domElement);

    ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(ambientLight);

    dirLight = new THREE.DirectionalLight(0xfffbeb, 0.9);
    dirLight.position.set(-25, 45, 25);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    const sr = 65;
    dirLight.shadow.camera.left = -sr;
    dirLight.shadow.camera.right = sr;
    dirLight.shadow.camera.top = sr;
    dirLight.shadow.camera.bottom = -sr;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 160;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshStandardMaterial({ color: C.water, roughness: 0.25, metalness: 0.1 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0;
    water.receiveShadow = true;
    scene.add(water);

    const stripeTex = createHazardStripeTexture();

    addPlatform('系館', -18, 4, 26, 26, stripeTex);
    addPlatform('圖書館', 13, 16, 24, 24, stripeTex);
    addPlatform('操場', 14, -16, 24, 24, stripeTex);
    addPlatform('水岸區', -18, 30, 20, 18, stripeTex);
    addPlatform('交通區', 29, 14, 18, 18, stripeTex);
    addPlatform('06 市場', 42, 8, 18, 18, stripeTex);
    addPlatform('觀景島', -15, -20, 16, 16, stripeTex);
    addPlatform('天安門島', 14, -40, 26, 24, stripeTex);
    addPlatform('摩天輪島', FERRIS_ISLAND.x, FERRIS_ISLAND.z, FERRIS_ISLAND.w, FERRIS_ISLAND.d, stripeTex);

    buildFerrisWheel(FERRIS_ISLAND.x, 1.2, FERRIS_ISLAND.z);
    buildElevatedMetroSystem();

    bridge(new THREE.Vector3(-5, 1.2, 10), new THREE.Vector3(1, 1.2, 12), 3.8);
    bridge(new THREE.Vector3(13, 1.2, 4), new THREE.Vector3(14, 1.2, -4), 3.8);
    bridge(new THREE.Vector3(-18, 1.2, 17), new THREE.Vector3(-18, 1.2, 21), 3.6);
    bridge(new THREE.Vector3(38, 1.2, 12), new THREE.Vector3(33, 1.2, 10), 3.6);
    bridge(new THREE.Vector3(-16, 1.2, -9), new THREE.Vector3(-15.5, 1.2, -12), 3.4);
    bridge(new THREE.Vector3(-23, 1.2, -20), new THREE.Vector3(-33, 1.2, -22), 3.6);
    bridge(new THREE.Vector3(14, 1.2, -28), new THREE.Vector3(14, 1.2, -28.2), 3.8);

    createTiananmen(14, 1.2, -46.5, 0);

    createIslandProtestor(8.5, 1.2, -35.5, 0xffffff, 0xef4444);
    createIslandProtestor(10.8, 1.2, -34.8, 0xe0f2fe, 0xf97316);
    createIslandProtestor(13.0, 1.2, -35.2, 0xffffff, 0xef4444);
    createIslandProtestor(15.2, 1.2, -34.6, 0xfef9c3, 0xef4444);
    createIslandProtestor(17.5, 1.2, -35.6, 0xffffff, 0xf97316);

    createIslandSoldier(5.2, 1.2, -39.5, 0.4);
    createIslandSoldier(7.5, 1.2, -39.5, 0.2);
    createIslandSoldier(20.5, 1.2, -39.5, -0.3);
    createIslandSoldier(22.8, 1.2, -39.5, -0.5);
    createIslandSoldier(9.5, 1.2, -42.0, 0);
    createIslandSoldier(18.5, 1.2, -42.0, 0);

    buildCampusLandmarks();

    createLowPolyTree(-26, 1.2, 0, 'green', 1.2);
    createLowPolyTree(-25, 1.2, 10, 'purple', 1.1);
    createLowPolyTree(-11, 1.2, -2, 'orange', 1.05);
    createLowPolyTree(18, 1.2, 22, 'green', 1.15);
    createLowPolyTree(5, 1.2, 22, 'purple', 0.95);
    createLowPolyTree(7, 1.2, -22, 'orange', 1.05);
    createLowPolyTree(21, 1.2, -10, 'purple', 0.95);
    createLowPolyTree(-18, 1.2, -23, 'orange', 1.1);

    createBench(-13, 1.2, 5, 0);
    createBench(8, 1.2, 12, -Math.PI / 2);
    createBench(8, 1.2, -12, Math.PI / 2);

    createStreetLamp(-8, 1.2, 6);
    createStreetLamp(4, 1.2, 14);
    createStreetLamp(9, 1.2, 6);
    createStreetLamp(15, 1.2, -8);
    createStreetLamp(-13, 1.2, 26);
    createStreetLamp(38, 1.2, 4);
    createStreetLamp(5.2, 1.2, -31.5);
    createStreetLamp(22.8, 1.2, -31.5);
    createStreetLamp(FERRIS_ISLAND.x - 6.5, 1.2, FERRIS_ISLAND.z + 5.5);

    trashCan(-11, 1.2, 10, 1.05);
    trashCan(7, 1.2, 18, 1.05);
    trashCan(46, 1.2, 4, 1.1);

    makeChibi(-18, 1.2, 30, { shirtColor: 0xffffff, redHelmet: true });
    createPlayerCharacter(-16, 1.2, 7);

    createDogWalker(
      [
        new THREE.Vector3(-16, 1.2, 9),
        new THREE.Vector3(-5, 1.2, 10),
        new THREE.Vector3(1, 1.2, 12),
        new THREE.Vector3(12, 1.2, 15)
      ],
      0.026
    );

    createMovingAgent(
      'moto',
      [
        new THREE.Vector3(13, 1.2, 15),
        new THREE.Vector3(29, 1.2, 14),
        new THREE.Vector3(35, 1.2, 11),
        new THREE.Vector3(42, 1.2, 8)
      ],
      0.06,
      0x1e293b,
      false,
      false
    );

    createMovingAgent(
      'walker',
      [
        new THREE.Vector3(8, 1.2, -10),
        new THREE.Vector3(20, 1.2, -10),
        new THREE.Vector3(20, 1.2, -22),
        new THREE.Vector3(8, 1.2, -22)
      ],
      0.028,
      0x38bdf8,
      true,
      false
    );

    createMovingAgent(
      'walker',
      [
        new THREE.Vector3(-23, 1.2, 11),
        new THREE.Vector3(-12, 1.2, 2)
      ],
      0.022,
      0xdb2777,
      false,
      false
    );
    createMovingAgent(
      'walker',
      [
        new THREE.Vector3(-15, 1.2, 4),
        new THREE.Vector3(-15, 1.2, 12)
      ],
      0.022,
      0xf59e0b,
      false,
      false
    );
    createMovingAgent(
      'cyclist',
      [
        new THREE.Vector3(-21, 1.2, 8),
        new THREE.Vector3(-5, 1.2, 10),
        new THREE.Vector3(1, 1.2, 12),
        new THREE.Vector3(13, 1.2, 16)
      ],
      0.05,
      0x2563eb,
      false,
      false
    );

    createMovingAgent(
      'convertible',
      [
        new THREE.Vector3(-18, 1.2, 8.5),
        new THREE.Vector3(-5, 1.2, 10),
        new THREE.Vector3(1, 1.2, 12),
        new THREE.Vector3(10, 1.2, 14)
      ],
      0.048,
      0xef4444,
      false,
      false
    );
    createMovingAgent(
      'convertible',
      [
        new THREE.Vector3(14, 1.2, -16),
        new THREE.Vector3(13, 1.2, -4),
        new THREE.Vector3(13, 1.2, 4),
        new THREE.Vector3(12, 1.2, 12)
      ],
      0.045,
      0x0ea5e9,
      false,
      false
    );
    createMovingAgent(
      'tank',
      [
        new THREE.Vector3(5.0, 1.2, -37.0),
        new THREE.Vector3(23.0, 1.2, -37.0)
      ],
      0.024,
      0x365314,
      false,
      true
    );

    createCoin(-16, 1.2, 9);
    createCoin(-12, 1.2, 3);
    createCoin(10, 1.2, 14);
    createCoin(14, 1.2, -14);
    createCoin(-18, 1.2, 27);
    createCoin(42, 1.2, 10);
    createCoin(14, 1.2, -33);
    createCoin(FERRIS_ISLAND.x + 4, 1.2, FERRIS_ISLAND.z + 4);

    createAirplane();
    createHud();

    // 建立面板並透過 mp.js 連線至全班共用伺服器
    createMultiplayerPanel();
    initMpConnection();

    const dom = renderer.domElement;
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('mousedown', (e) => {
      if (isFirstPerson) {
        requestFpPointerLock();
        return;
      }
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      if (e.button === 0) isDraggingRotate = true;
      if (e.button === 2) isDraggingPan = true;
    });

    document.addEventListener('pointerlockchange', () => {
      const ridingSpecial = metroPassengers.some((mp) => mp.kind === 'player') || isRidingFerris;
      if (document.pointerLockElement !== dom && isFirstPerson && !ridingSpecial) {
        isFirstPerson = false;
        updateCameraFromAngles();
        updateHud();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (isFirstPerson) {
        if (document.pointerLockElement === dom) {
          const sens = 0.0024;
          fpYaw -= (e.movementX || 0) * sens;
          fpPitch = clamp(fpPitch - (e.movementY || 0) * sens, -Math.PI * 0.42, Math.PI * 0.42);
          if (!metroPassengers.some((mp) => mp.kind === 'player') && !isRidingFerris) {
            updateCameraFromAngles();
          }
        } else if (isDraggingRotate) {
          const dx = e.clientX - lastMouseX;
          const dy = e.clientY - lastMouseY;
          lastMouseX = e.clientX;
          lastMouseY = e.clientY;
          fpYaw -= dx * 0.006;
          fpPitch = clamp(fpPitch - dy * 0.006, -Math.PI * 0.42, Math.PI * 0.42);
          if (!metroPassengers.some((mp) => mp.kind === 'player') && !isRidingFerris) {
            updateCameraFromAngles();
          }
        }
        return;
      }

      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;

      if (isDraggingRotate) {
        camYaw -= dx * 0.008;
        camPitch = Math.max(0.15, Math.min(Math.PI / 2 - 0.05, camPitch + dy * 0.008));
        updateCameraFromAngles();
      } else if (isDraggingPan) {
        const right = new THREE.Vector3();
        camera.getWorldDirection(right);
        right.cross(camera.up).normalize();
        const panScale = viewSize * 0.0018;
        lookAtTarget.addScaledVector(right, -dx * panScale);
        lookAtTarget.z += dy * panScale;
        updateCameraFromAngles();
      }
    });

    window.addEventListener('mouseup', () => {
      isDraggingRotate = false;
      isDraggingPan = false;
    });

    window.addEventListener(
      'wheel',
      (e) => {
        if (isFirstPerson) return;
        e.preventDefault();
        viewSize += e.deltaY * 0.03;
        viewSize = Math.max(16, Math.min(140, viewSize));
        updateCameraFromAngles();
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (stationPickerEl) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeStationPicker();
          if (isFirstPerson) requestFpPointerLock();
          return;
        }
        const num = parseInt(e.key, 10);
        if (!isNaN(num) && num >= 1 && num <= metroStations.length && pendingFromStation) {
          e.preventDefault();
          const targetSt = metroStations[num - 1];
          boardMetroToStation(pendingFromStation, targetSt);
          return;
        }
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key) ||
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)
      ) {
        e.preventDefault();
      }

      if (e.key) pressedKeys.add(e.key);
      if (e.code) pressedKeys.add(e.code);

      if (!e.repeat && (e.key === 'i' || e.key === 'I' || e.code === 'KeyI')) {
        toggleFirstPersonView();
      }
      if (!e.repeat && (e.key === 'f' || e.key === 'F' || e.code === 'KeyF')) {
        toggleFerrisWheelRide();
      }
      if (!e.repeat && (e.key === 'm' || e.key === 'M' || e.code === 'KeyM')) {
        triggerMetroInteraction();
      }
      if (!e.repeat && (e.key === 'n' || e.key === 'N' || e.code === 'KeyN')) {
        toggleNightMode();
      }
      if (!e.repeat && (e.key === 'y' || e.key === 'Y' || e.code === 'KeyY')) {
        togglePlayerDriveCar();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key) pressedKeys.delete(e.key);
      if (e.code) pressedKeys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      pressedKeys.clear();
    });

    window.addEventListener('resize', () => {
      if (!camera || !renderer) return;
      const nw = window.innerWidth || 800;
      const nh = window.innerHeight || 600;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
  } catch (err) {
    showError(err && err.message ? err.message : String(err));
  }
}

function draw() {
  try {
    if (!renderer || !scene || !camera) return;

    const now = performance.now();
    const dtSeconds = Math.min((now - lastFrameTime) / 1000, 0.1);
    lastFrameTime = now;

    updatePlayerMovement(dtSeconds);
    emitPlayerMoveIfReady(now);
    updateMovingAgents(dtSeconds);
    updateMetroSystem(dtSeconds);
    updateFerrisWheel(dtSeconds);
    updateFireworks(dtSeconds);
    updateCoins();
    updateAirplane();

    renderer.render(scene, camera);
  } catch (err) {
    showError(err && err.message ? err.message : String(err));
  }
}