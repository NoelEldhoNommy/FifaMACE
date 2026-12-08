
    import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
    import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app-check.js";
    import { getAuth, signInWithCustomToken, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
    import { getFirestore, collection, getDocs, doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, increment, writeBatch, onSnapshot, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
    import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js";
    import { getMessaging, getToken, onMessage, deleteToken } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-messaging.js";


    // Custom Cursor Logic
    document.addEventListener('DOMContentLoaded', () => {
      const dot = document.getElementById('custom-cursor-dot');
      const ring = document.getElementById('custom-cursor-ring');

      window.addEventListener('mousemove', (e) => {
        dot.style.top = `${e.clientY}px`;
        dot.style.left = `${e.clientX}px`;
        ring.style.transform = `translate(calc(${e.clientX}px - 50%), calc(${e.clientY}px - 50%))`;
      });

      const interactiveElements = document.querySelectorAll('button, a, input, select, .cursor-pointer');
      interactiveElements.forEach(el => {
        el.addEventListener('mouseenter', () => ring.classList.add('hovering'));
        el.addEventListener('mouseleave', () => ring.classList.remove('hovering'));
      });
    });

    const firebaseConfig = {

      apiKey: "YOUR_FIREBASE_API_KEY",

      authDomain: "YOUR_FIREBASE_PROJECT_ID.firebaseapp.com",

      projectId: "YOUR_FIREBASE_PROJECT_ID",

      storageBucket: "YOUR_FIREBASE_PROJECT_ID.firebasestorage.app",

      messagingSenderId: "YOUR_MESSAGING_SENDER_ID",

      appId: "1:YOUR_FIREBASE_WEB_APP_SUFFIX",

      measurementId: "YOUR_GA_MEASUREMENT_ID"

    };

    const app = initializeApp(firebaseConfig);
    const appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider('YOUR_RECAPTCHA_ENTERPRISE_SITE_KEY'),
      isTokenAutoRefreshEnabled: true
    });
    const auth = getAuth(app);
    const db = getFirestore(app);
    const functions = getFunctions(app);
    const messaging = getMessaging(app);
    const appId = typeof __app_id !== 'undefined' ? __app_id : 'fifa-predictions-app';
    
    // Foreground FCM listener
    onMessage(messaging, (payload) => {
      console.log('Message received. ', payload);
      alert(`[New Alert] ${payload.notification.title}\n${payload.notification.body}`);
    });
    
    window.togglePushNotifications = async () => {
      if (!state.user || !state.currentUserProfile || !state.currentUserProfile.isPremium) {
        alert("Only Premium users can enable notifications.");
        return;
      }
      
      const pushBtn = document.getElementById('btn-enable-push');
      const isCurrentlyEnabled = localStorage.getItem('push_enabled') === 'true';

      try {
        if (isCurrentlyEnabled) {
          const vapidKey = "YOUR_FCM_VAPID_PUBLIC_KEY";
          const currentToken = await getToken(messaging, { vapidKey });
          if (currentToken) {
            const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'userProfiles', state.user.uid);
            await updateDoc(profileRef, {
              fcmTokens: arrayRemove(currentToken)
            });
            await deleteToken(messaging);
          }
          localStorage.setItem('push_enabled', 'false');
          if (pushBtn) pushBtn.innerHTML = 'Turn On Live Alerts';
          alert("Push notifications disabled.");
        } else {
          const permission = await Notification.requestPermission();
          if (permission === 'granted') {
            const vapidKey = "YOUR_FCM_VAPID_PUBLIC_KEY";
            const currentToken = await getToken(messaging, { vapidKey });
            if (currentToken) {
              const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'userProfiles', state.user.uid);
              await updateDoc(profileRef, {
                fcmTokens: arrayUnion(currentToken)
              });
              localStorage.setItem('push_enabled', 'true');
              if (pushBtn) pushBtn.innerHTML = 'Turn Off Live Alerts';
              alert("Push notifications enabled successfully!");
            } else {
              console.warn('No token available.');
            }
          } else {
            alert("Permission denied.");
          }
        }
      } catch (err) {
        console.error('An error occurred while toggling token. ', err);
      }
    };

    window.showUserStats = (userId) => {
      if (!state.currentUserProfile || !state.currentUserProfile.isPremium) return;
      
      const sortedProfiles = [...state.profiles].sort((a, b) => (b.score || 0) - (a.score || 0));
      const profileIndex = sortedProfiles.findIndex(p => p.id === userId);
      if (profileIndex === -1) return;
      
      const profile = sortedProfiles[profileIndex];
      const rank = profileIndex + 1;
      
      const userPreds = state.predictions.filter(p => p.userId === userId);
      let perfect = 0; let correct = 0;
      userPreds.forEach(pred => {
        const poll = state.polls.find(p => p.id === pred.pollId);
        if (poll && poll.status === 'resolved') {
          const resultMatch = pred.selection === poll.result;
          const scoreMatch = resultMatch && (Number(pred.scoreA) === Number(poll.finalScoreA) && Number(pred.scoreB) === Number(poll.finalScoreB));
          if (scoreMatch) perfect++;
          else if (resultMatch) correct++;
        }
      });

      const modal = document.getElementById('user-stats-modal');
      const content = document.getElementById('user-stats-modal-content');
      
      let rankColor = 'text-[#ffc533]';
      if (rank === 2) rankColor = 'text-[#cdcdcd]';
      if (rank === 3) rankColor = 'text-[#c08257]';
      if (rank > 3) rankColor = 'text-white';

      const isPremium = profile.isPremium === true;
      const gradObj = (typeof PREMIUM_GRADIENTS !== 'undefined') ? PREMIUM_GRADIENTS.find(g => g.id === profile.premiumGradient) : null;
      const gradClass = gradObj ? gradObj.class : 'premium-name-glow';
      const nameDisplay = isPremium ? `<span class="${gradClass}">${profile.displayName || 'Anonymous'}</span>` : (profile.displayName || 'Anonymous');
      const iconId = profile.premiumIcon || 'sparkle';
      const customIconSvg = (typeof PREMIUM_ICONS !== 'undefined' ? PREMIUM_ICONS.find(ic => ic.id === iconId)?.svg : '') || '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>';
      
      let avatarHtml = '';
      if (isPremium) {
        const innerAvatar = profile.avatarUrl ? `<img src="${profile.avatarUrl}" class="w-full h-full object-cover">` : `<span class="text-[24px] text-white font-bold">${(profile.displayName || '?').charAt(0).toUpperCase()}</span>`;
        const neonColor = gradObj ? (gradObj.colors.includes('ffc533') ? 'rgba(255,197,51,0.5)' :
          gradObj.colors.includes('00ffcc') ? 'rgba(0,255,204,0.5)' :
            gradObj.colors.includes('00ff87') ? 'rgba(0,255,135,0.5)' :
              gradObj.colors.includes('ff0844') ? 'rgba(255,8,68,0.5)' :
                gradObj.colors.includes('2193b0') ? 'rgba(33,147,176,0.5)' : 'rgba(255,255,255,0.5)') : 'rgba(255,197,51,0.5)';
        avatarHtml = `<div class="relative w-20 h-20 mx-auto rounded-full flex items-center justify-center bg-[#1a1a1b] shrink-0 mb-4" style="box-shadow: 0 0 15px ${neonColor}, inset 0 0 8px ${neonColor}; border: 2px solid ${neonColor}">
            <div class="w-full h-full rounded-full overflow-hidden absolute inset-0 flex items-center justify-center">${innerAvatar}</div>
            <div class="absolute -top-1 -right-1 w-6 h-6 bg-[#121212] rounded-full flex items-center justify-center shadow-[0_0_8px_${neonColor}] z-20 text-white p-1">${customIconSvg}</div>
          </div>`;
      } else {
        const innerAvatar = profile.avatarUrl ? `<img src="${profile.avatarUrl}" class="w-full h-full object-cover">` : `<span class="text-[24px] text-[#9c9c9d] font-bold">${(profile.displayName || '?').charAt(0).toUpperCase()}</span>`;
        avatarHtml = `<div class="relative w-20 h-20 mx-auto rounded-full flex items-center justify-center bg-[#1a1a1b] border border-[#242728] shrink-0 overflow-hidden mb-4">${innerAvatar}</div>`;
      }
      
      content.innerHTML = `
        <div class="flex flex-col items-center justify-center text-center">
          ${avatarHtml}
          <div class="text-[24px] font-bold text-white mb-1 flex items-center gap-2 justify-center">${nameDisplay}</div>
          <div class="text-[#9c9c9d] text-[14px] mb-6 flex items-center justify-center gap-2">
            <span><i class="fa-solid fa-graduation-cap"></i> ${profile.department || 'Unknown Dept'} ${profile.year ? '• ' + profile.year : ''}</span>
          </div>
          
          <div class="grid grid-cols-2 gap-4 w-full">
            <div class="bg-[#1a1a1b] border border-[#242728] rounded-xl p-4 flex flex-col items-center relative overflow-hidden">
              <span class="text-[#6a6b6c] text-[11px] uppercase tracking-wider mb-1 z-10">Global Rank</span>
              <span class="text-[28px] font-black ${rankColor} z-10 drop-shadow-md">#${rank}</span>
              ${rank === 1 ? '<div class="absolute inset-0 bg-gradient-to-b from-[#ffc533]/10 to-transparent z-0"></div>' : ''}
            </div>
            <div class="bg-[#1a1a1b] border border-[#242728] rounded-xl p-4 flex flex-col items-center relative overflow-hidden">
              <span class="text-[#6a6b6c] text-[11px] uppercase tracking-wider mb-1 z-10">Total Score</span>
              <span class="text-[28px] font-bold text-[#59d499] z-10">${profile.score || 0}</span>
              <div class="absolute inset-0 bg-gradient-to-b from-[#59d499]/5 to-transparent z-0"></div>
            </div>
            <div class="bg-[#1a1a1b] border border-[#242728] rounded-xl p-4 flex flex-col items-center">
              <span class="text-[#6a6b6c] text-[11px] uppercase tracking-wider mb-1 flex items-center gap-1"><i class="fa-solid fa-bullseye"></i> Perfect</span>
              <span class="text-[20px] font-bold text-[#57c1ff]">${perfect}</span>
            </div>
            <div class="bg-[#1a1a1b] border border-[#242728] rounded-xl p-4 flex flex-col items-center">
              <span class="text-[#6a6b6c] text-[11px] uppercase tracking-wider mb-1 flex items-center gap-1"><i class="fa-solid fa-check"></i> Correct</span>
              <span class="text-[20px] font-bold text-[#ffc533]">${correct}</span>
            </div>
          </div>
        </div>
      `;
      modal.classList.remove('hidden');
    };

    const state = {
      user: null,
      polls: [],
      predictions: [],
      profiles: [],
      quizzes: [],
      quizResponses: [],
      currentUserProfile: null,
      currentView: 'landing',
      currentTab: 'matches'
    };

    const CLOUDFLARE_WORKER_URL = "REDACTED_WORKER_URL";

    async function initAuth() {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        }
      } catch (err) {
        console.error("Auth error:", err);
      }
    }

    onAuthStateChanged(auth, (user) => {
      state.user = user;
      if (!user) {
        state.currentUserProfile = null;
      }
      updateNavigationUI();
      if (user) {
        if (state.currentView === 'landing') {
          window.switchView('dashboard');
        }
        fetchFirestoreData();
      }
    });

    initAuth();

    async function fetchFirestoreData() {
      try {
        const pollsRef = collection(db, 'artifacts', appId, 'public', 'data', 'polls');
        const predictionsRef = collection(db, 'artifacts', appId, 'public', 'data', 'predictions');
        const profilesRef = collection(db, 'artifacts', appId, 'public', 'data', 'userProfiles');
        const quizzesRef = collection(db, 'artifacts', appId, 'public', 'data', 'quizzes');
        const quizResponsesRef = collection(db, 'artifacts', appId, 'public', 'data', 'quizResponses');

        const [pollsSnap, predictionsSnap, profilesSnap, quizzesSnap, quizResponsesSnap] = await Promise.all([
          getDocs(pollsRef),
          getDocs(predictionsRef),
          getDocs(profilesRef),
          getDocs(quizzesRef),
          getDocs(quizResponsesRef)
        ]);

        state.polls = pollsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        state.predictions = predictionsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        state.profiles = profilesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        state.quizzes = quizzesSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        state.quizResponses = quizResponsesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        if (state.user) {
          state.currentUserProfile = state.profiles.find(p => p.id === state.user.uid) || null;
        }

        updateNavigationUI();
        renderAll();
      } catch (err) {
        console.error("Error fetching Firestore data:", err);
      }
    }

    window.switchView = (viewName) => {
      const currentEl = document.getElementById(`view-${state.currentView}`);
      currentEl.classList.remove('view-active');
      currentEl.classList.add('view-hidden');

      setTimeout(() => {
        if (state.currentView !== currentEl.id.replace('view-', '')) {
          currentEl.style.display = 'none';
        }
      }, 400);

      setTimeout(() => {
        const nextEl = document.getElementById(`view-${viewName}`);
        nextEl.style.display = 'block';
        void nextEl.offsetWidth;

        nextEl.classList.remove('view-hidden');
        nextEl.classList.add('view-active');

        state.currentView = viewName;
        updateNavigationUI();
        renderAll();

        if (viewName === 'landing') {
          window.fetchAndRenderLiveHub();
        } else if (viewName === 'dashboard' || viewName === 'admin') {
          fetchFirestoreData();
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 200);
    };

    window.switchTab = (tabName) => {
      state.currentTab = tabName;

      const tabMatches = document.getElementById('tab-matches');
      const tabLeaderboard = document.getElementById('tab-leaderboard');
      const tabQuizzes = document.getElementById('tab-quizzes');
      const tabLiveHub = document.getElementById('tab-livehub');

      const contentMatches = document.getElementById('content-matches');
      const contentLeaderboard = document.getElementById('content-leaderboard');
      const contentQuizzes = document.getElementById('content-quizzes');
      const contentLiveHub = document.getElementById('content-livehub');

      [tabMatches, tabLeaderboard, tabQuizzes, tabLiveHub].forEach(tab => {
        if (!tab) return;
        if (tab.id === 'tab-livehub') {
          tab.className = "px-4 py-1.5 rounded-full text-[14px] transition-colors text-[#9c9c9d] hover:text-white whitespace-nowrap flex items-center gap-1";
        } else {
          tab.className = "px-4 py-1.5 rounded-full text-[14px] transition-colors text-[#9c9c9d] hover:text-white whitespace-nowrap";
        }
      });

      [contentMatches, contentLeaderboard, contentQuizzes, contentLiveHub].forEach(content => {
        if (content && !content.classList.contains('hidden')) {
          content.style.opacity = 0;
          setTimeout(() => content.classList.add('hidden'), 150);
        }
      });

      setTimeout(() => {
        if (tabName === 'matches') {
          tabMatches.className = "px-4 py-1.5 rounded-full text-[14px] transition-colors bg-[#1a1a1b] text-white whitespace-nowrap";
          contentMatches.classList.remove('hidden');
          setTimeout(() => contentMatches.style.opacity = 1, 10);
        } else if (tabName === 'leaderboard') {
          tabLeaderboard.className = "px-4 py-1.5 rounded-full text-[14px] transition-colors bg-[#1a1a1b] text-white whitespace-nowrap";
          contentLeaderboard.classList.remove('hidden');
          setTimeout(() => contentLeaderboard.style.opacity = 1, 10);
        } else if (tabName === 'quizzes') {
          tabQuizzes.className = "px-4 py-1.5 rounded-full text-[14px] transition-colors bg-[#1a1a1b] text-white whitespace-nowrap";
          contentQuizzes.classList.remove('hidden');
          setTimeout(() => contentQuizzes.style.opacity = 1, 10);
        } else if (tabName === 'livehub') {
          tabLiveHub.className = "px-4 py-1.5 rounded-full text-[14px] transition-colors bg-[#1a1a1b] text-white whitespace-nowrap flex items-center gap-1";
          contentLiveHub.classList.remove('hidden');
          setTimeout(() => contentLiveHub.style.opacity = 1, 10);
        }
      }, 150);
    };

    function updateNavigationUI() {
      const navLinks = document.getElementById('nav-links');
      const navDash = document.getElementById('nav-dash');
      const navAdmin = document.getElementById('nav-admin');
      const scoreDisplay = document.getElementById('user-score-display');
      const scoreValue = document.getElementById('user-score-value');
      const profileBtn = document.getElementById('nav-profile-btn');

      if (state.currentView === 'landing') {
        navLinks.classList.remove('opacity-100');
        navLinks.classList.add('opacity-0');
        setTimeout(() => navLinks.classList.add('hidden'), 300);
      } else {
        navLinks.classList.remove('hidden');
        setTimeout(() => {
          navLinks.classList.add('md:flex');
          navLinks.classList.remove('opacity-0');
          navLinks.classList.add('opacity-100');
        }, 10);

        navDash.className = `text-[14px] font-medium transition-colors ${state.currentView === 'dashboard' ? 'text-white' : 'text-[#9c9c9d] hover:text-white'}`;

        if (state.currentUserProfile && state.currentUserProfile.isAdmin === true) {
          navAdmin.classList.remove('hidden');
          navAdmin.className = `text-[14px] font-medium transition-colors ${state.currentView === 'admin' ? 'text-white' : 'text-[#9c9c9d] hover:text-white'}`;
        } else {
          navAdmin.classList.add('hidden');
          if (state.currentView === 'admin') window.switchView('dashboard');
        }
      }

      if (state.currentUserProfile) {
        scoreDisplay.classList.remove('hidden');
        scoreValue.textContent = state.currentUserProfile.score || 0;
        profileBtn.textContent = state.currentUserProfile.displayName;
        
        const pushBtn = document.getElementById('btn-enable-push');
        if (pushBtn) {
          if (state.currentUserProfile.isPremium) {
            pushBtn.classList.remove('hidden');
            pushBtn.classList.add('flex');
            pushBtn.innerHTML = localStorage.getItem('push_enabled') === 'true' 
                ? 'Turn Off Live Alerts'
                : 'Turn On Live Alerts';
          } else {
            pushBtn.classList.add('hidden');
            pushBtn.classList.remove('flex');
          }
        }
      } else if (state.user) {
        scoreDisplay.classList.add('hidden');
        profileBtn.textContent = 'Complete Profile';
      } else {
        scoreDisplay.classList.add('hidden');
        profileBtn.textContent = 'Sign In';
      }
    }

    function renderAll() {
      if (state.currentView === 'dashboard') {
        renderMatches();
        renderLeaderboard();
        renderQuizzes();
      } else if (state.currentView === 'admin') {
        renderAdminPolls();
        renderAdminQuizzes();
        renderAdminParticipants();
      }

      if (typeof renderLandingMockupMatches === 'function') {
        renderLandingMockupMatches();
      }
      if (typeof renderLandingLeaderboard === 'function') {
        renderLandingLeaderboard();
      }
    }

    function renderLandingLeaderboard() {
      const container = document.getElementById('landing-leaderboard-list');
      if (!container) return;

      const sortedProfiles = [...state.profiles].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5);

      if (sortedProfiles.length === 0) {
        container.innerHTML = `<div class="px-6 py-8 text-center text-[#9c9c9d]">No players ranked yet. Get ahead of the curve!</div>`;
        return;
      }

      const maxScore = Math.max(...sortedProfiles.map(p => p.score || 0), 1);

      const html = sortedProfiles.map((profile, idx) => {
        const isMe = profile.id === state.user?.uid;
        const rankColor = idx === 0 ? 'text-[#ffc533]' : idx === 1 ? 'text-[#cdcdcd]' : idx === 2 ? 'text-[#c08257]' : 'text-[#6a6b6c]';
        const percentage = Math.max(((profile.score || 0) / maxScore) * 100, 2);

        return `
          <div class="relative px-6 py-4 border-b border-[#242728] last:border-0 ${isMe ? 'bg-[rgba(255,255,255,0.02)]' : ''} overflow-hidden group hover:bg-[#101111] transition-colors">
            <div class="absolute top-0 left-0 h-full bg-[#1a1a1b]/80 z-0 transition-all duration-1000 ease-out" style="width: ${percentage}%"></div>
            <div class="relative z-10 flex items-center justify-between">
              <div class="flex items-center gap-4">
                <div class="w-6 text-center text-[15px] font-bold ${rankColor}">${idx + 1}</div>
                <div class="text-[14px] text-white font-medium">
                  ${profile.displayName || 'Anonymous Player'}
                  <span class="text-[#6a6b6c] text-[12px] font-normal ml-2 hidden sm:inline">${profile.department || ''}</span>
                </div>
              </div>
              <div class="text-[16px] font-semibold text-white drop-shadow-md">
                ${profile.score || 0} <span class="text-[#6a6b6c] text-[12px] font-normal">pts</span>
              </div>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = html;
    }

    function renderLandingMockupMatches() {
      const container = document.getElementById('landing-mockup-matches');
      if (!container) return;

      const activePolls = state.polls.filter(p => p.status === 'published' || p.status === 'closed').slice(0, 3);

      if (activePolls.length > 0) {
        container.innerHTML = activePolls.map(poll => `
          <div onclick="window.handleGetStarted()" class="flex items-center justify-between px-3 py-2 bg-[#121212] rounded-[6px] mt-1 cursor-pointer hover:bg-[#1a1a1b] transition-colors">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-[6px] bg-[#242728] flex items-center justify-center text-[14px]">⚽️</div>
              <span class="text-white text-[14px]">${poll.teamA} vs ${poll.teamB}</span>
            </div>
            <div class="flex gap-2">
              <span class="bg-[#101111] text-[#9c9c9d] border border-[#242728] text-[12px] px-2 py-1 rounded-[4px]">${poll.status === 'closed' ? 'Closed' : 'Lock Prediction'}</span>
              <span class="bg-[#101111] text-[#cdcdcd] border border-[#242728] text-[12px] px-2 py-1 rounded-[4px]">⏎</span>
            </div>
          </div>
        `).join('');
      } else {
        container.innerHTML = `
          <div class="flex items-center justify-center px-3 py-6 mt-1 text-[#6a6b6c] text-[13px] bg-[#121212]/50 rounded-[6px] border border-dashed border-[#242728]">
            No active matches right now. Check back later!
          </div>
         `;
      }
      attachCursorEvents();
    }

    function renderMatches() {
      const container = document.getElementById('content-matches');
      const activePolls = state.polls.filter(p => p.status === 'published' || p.status === 'closed');

      if (activePolls.length === 0) {
        container.innerHTML = `<div class="text-center py-12 text-[#9c9c9d]">No active matches available right now.</div>`;
        return;
      }

      const html = activePolls.map(poll => {
        const myPrediction = state.predictions.find(p => p.pollId === poll.id && p.userId === state.user?.uid);
        const isClosed = poll.status === 'closed' || new Date(poll.closeTime) < new Date();

        const badgeColor = isClosed ? 'bg-[#101111] text-[rgba(255,255,255,0.72)] border border-[#242728]' : 'bg-[rgba(89,212,153,0.15)] text-[#59d499]';
        const badgeText = isClosed ? 'Closed' : 'Live';
        const closeTimeString = new Date(poll.closeTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const renderButton = (opt, label) => {
          const isSelected = myPrediction?.selection === opt;
          let btnClasses = "px-4 py-2 rounded-[8px] text-[14px] font-medium transition-colors border ";

          if (isSelected) {
            btnClasses += "bg-white text-black border-white ";
          } else {
            btnClasses += "bg-[#101111] text-[#cdcdcd] border-[#242728] hover:border-[#434345] hover:bg-[#121212] ";
          }

          if (isClosed && !isSelected) btnClasses += "opacity-30 cursor-not-allowed ";
          if (isClosed && isSelected) btnClasses += "opacity-80 cursor-not-allowed ";

          return `<button 
            onclick="window.submitPrediction('${poll.id}', '${opt}')" 
            ${isClosed ? 'disabled' : ''} 
            class="${btnClasses}">
            ${label} ${isSelected ? '✓' : ''}
          </button>`;
        };

        return `
          <div class="card flex flex-col gap-4">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div class="flex gap-2 items-center mb-2">
                  <span class="${badgeColor} text-[12px] px-[8px] py-[2px] rounded-[4px] font-medium">${badgeText}</span>
                  <span class="text-[#9c9c9d] text-[13px]">Closes: ${closeTimeString}</span>
                </div>
                <h3 class="text-[20px] font-medium text-white mb-1">${poll.teamA} vs ${poll.teamB}</h3>
              </div>
              <div class="flex flex-col sm:flex-row gap-2">
                ${renderButton('A', poll.teamA)}
                ${renderButton('Draw', 'Draw')}
                ${renderButton('B', poll.teamB)}
              </div>
            </div>
            
            <div class="pt-4 border-t border-[#242728] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="text-[13px] text-[#9c9c9d]">
                <strong class="text-[#cdcdcd]">Exact Score (+3 pts):</strong> Required
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[12px] text-[#6a6b6c]">${poll.teamA}</span>
                <input type="number" id="pred-scoreA-${poll.id}" value="${myPrediction?.scoreA ?? ''}" min="0" class="input-field !w-14 !py-1 text-center" ${isClosed || myPrediction ? 'disabled' : ''} placeholder="-">
                <span class="text-[#6a6b6c]">-</span>
                <input type="number" id="pred-scoreB-${poll.id}" value="${myPrediction?.scoreB ?? ''}" min="0" class="input-field !w-14 !py-1 text-center" ${isClosed || myPrediction ? 'disabled' : ''} placeholder="-">
                <span class="text-[12px] text-[#6a6b6c]">${poll.teamB}</span>
                ${myPrediction ? `<span class="text-[#59d499] text-[12px] ml-2 font-medium flex items-center gap-1"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Locked</span>` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = html;
      attachCursorEvents();
    }

    function renderLeaderboard() {
      const container = document.getElementById('leaderboard-list');
      const sortedProfiles = [...state.profiles].sort((a, b) => (b.score || 0) - (a.score || 0));

      if (sortedProfiles.length === 0) {
        container.innerHTML = `<div class="px-6 py-8 text-center text-[#9c9c9d]">No players ranked yet.</div>`;
        return;
      }

      const maxScore = Math.max(...sortedProfiles.map(p => p.score || 0), 1);

      const html = sortedProfiles.map((profile, idx) => {
        const isMe = profile.id === state.user?.uid;
        const rankColor = idx < 3 ? 'text-[#ffc533]' : 'text-[#6a6b6c]';
        const percentage = Math.max(((profile.score || 0) / maxScore) * 100, 2);

        return `
          <div class="relative px-6 py-4 border-b border-[#242728] last:border-0 ${isMe ? 'bg-[rgba(255,255,255,0.02)]' : ''} overflow-hidden group hover:bg-[#101111] transition-colors">
            <div class="absolute top-0 left-0 h-full bg-[#1a1a1b]/80 z-0 transition-all duration-1000 ease-out" style="width: ${percentage}%"></div>
            <div class="relative z-10 flex items-center justify-between">
              <div class="flex items-center gap-4">
                <div class="w-6 text-center text-[15px] font-medium ${rankColor}">${idx + 1}</div>
                <div class="text-[14px] text-white font-medium">
                  ${profile.displayName || 'Anonymous Player'}
                  <span class="text-[#6a6b6c] text-[12px] font-normal ml-2">${profile.department || ''} ${profile.year ? '- ' + profile.year : ''}</span>
                  ${isMe ? '<span class="ml-2 text-[#57c1ff] text-[12px] font-medium border border-[#57c1ff]/20 bg-[#57c1ff]/10 px-1.5 py-0.5 rounded-[4px]">(You)</span>' : ''}
                </div>
              </div>
              <div class="text-[16px] font-semibold text-white drop-shadow-md">
                ${profile.score || 0} <span class="text-[#6a6b6c] text-[12px] font-normal">pts</span>
              </div>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = html;
    }

    function renderQuizzes() {
      const container = document.getElementById('quizzes-list');

      if (state.quizzes.length === 0) {
        container.innerHTML = `<div class="text-center py-12 text-[#9c9c9d] border border-dashed border-[#242728] rounded-[10px] bg-[#121212]/50">No trivia questions available right now.</div>`;
        return;
      }

      const html = state.quizzes.map((quiz, qIndex) => {
        const optionsHtml = quiz.options.map((opt, oIndex) => {
          return `<button 
                    class="quiz-btn" 
                    id="quiz-${quiz.id}-opt-${oIndex}"
                    onclick="window.handleQuizAnswer('${quiz.id}', ${oIndex}, ${quiz.correctOptionIndex})"
                  >${opt}</button>`;
        }).join('');

        return `
          <div class="card p-6" id="quiz-card-${quiz.id}">
            <h4 class="text-[18px] font-medium text-white mb-4 leading-snug">${quiz.question}</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${optionsHtml}
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = html;
      attachCursorEvents();
    }

    window.handleQuizAnswer = async (quizId, selectedIndex, correctIndex) => {
      if (!state.user) {
        window.showAuthModal();
        return;
      }

      const card = document.getElementById(`quiz-card-${quizId}`);
      if (!card) return;

      const buttons = card.querySelectorAll('.quiz-btn');
      buttons.forEach((btn, idx) => {
        btn.disabled = true;

        if (idx === correctIndex) {
          btn.classList.add('correct');
        } else if (idx === selectedIndex && selectedIndex !== correctIndex) {
          btn.classList.add('wrong');
        } else {
          btn.style.opacity = '0.5';
        }
      });

      if (state.user) {
        try {
          const respRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'quizResponses'));
          await setDoc(respRef, {
            quizId,
            userId: state.user.uid,
            selectedIndex,
            isCorrect: selectedIndex === correctIndex,
            timestamp: new Date().toISOString()
          });
          // Optimistically update state so admin view without refresh shows it
          state.quizResponses.push({
            id: respRef.id,
            quizId,
            userId: state.user.uid,
            selectedIndex,
            isCorrect: selectedIndex === correctIndex,
            timestamp: new Date().toISOString()
          });
        } catch (err) {
          console.error("Error saving quiz response:", err);
        }
      }
    };

    function renderAdminPolls() {
      const container = document.getElementById('admin-polls-list');

      if (state.polls.length === 0) {
        container.innerHTML = `<div class="text-[#6a6b6c] text-[14px]">No polls created yet.</div>`;
        return;
      }

      const getBadge = (status) => {
        const styles = {
          draft: 'bg-[#101111] text-[rgba(255,255,255,0.72)] border border-[#242728]',
          published: 'bg-[rgba(89,212,153,0.15)] text-[#59d499]',
          closed: 'bg-[rgba(255,197,51,0.15)] text-[#ffc533]',
          resolved: 'bg-[rgba(87,193,255,0.15)] text-[#57c1ff]'
        };
        return `<span class="${styles[status] || styles.draft} text-[12px] px-[8px] py-[2px] rounded-[4px] font-medium uppercase">${status}</span>`;
      };

      const html = state.polls.map(poll => {
        let controls = '';
        if (poll.status === 'draft') {
          controls = `<button onclick="window.updatePollStatus('${poll.id}', 'published')" class="btn-secondary">Publish</button>
                      <button onclick="window.handleDeletePoll('${poll.id}')" class="text-[13px] text-[#ff6161] hover:underline px-2">Delete</button>`;
        } else if (poll.status === 'published') {
          controls = `<button onclick="window.updatePollStatus('${poll.id}', 'closed')" class="btn-secondary">Force Close</button>
                      <button onclick="window.handleDeletePoll('${poll.id}')" class="text-[13px] text-[#ff6161] hover:underline px-2">Delete</button>`;
        } else if (poll.status === 'closed') {
          controls = `
            <div class="flex items-center gap-2 border border-[#242728] rounded-[8px] p-2 bg-[#0d0d0d] flex-wrap w-full">
              <span class="text-[12px] text-[#6a6b6c]">Final Score:</span>
              <input type="number" id="admin-resA-${poll.id}" class="input-field !w-12 !py-1 text-center" placeholder="A" min="0">
              <span class="text-[#6a6b6c]">-</span>
              <input type="number" id="admin-resB-${poll.id}" class="input-field !w-12 !py-1 text-center" placeholder="B" min="0">
              <span class="text-[12px] text-[#6a6b6c] ml-2">Winner:</span>
              <button onclick="window.resolvePoll('${poll.id}', 'A')" class="px-3 py-1 bg-[#121212] hover:bg-[#1a1a1a] text-white text-[13px] rounded-[4px]">${poll.teamA}</button>
              <button onclick="window.resolvePoll('${poll.id}', 'Draw')" class="px-3 py-1 bg-[#121212] hover:bg-[#1a1a1a] text-white text-[13px] rounded-[4px]">Draw</button>
              <button onclick="window.resolvePoll('${poll.id}', 'B')" class="px-3 py-1 bg-[#121212] hover:bg-[#1a1a1a] text-white text-[13px] rounded-[4px]">${poll.teamB}</button>
            </div>
            <button onclick="window.handleDeletePoll('${poll.id}')" class="text-[13px] text-[#ff6161] hover:underline px-2 mt-2 self-end">Delete</button>
          `;
        } else if (poll.status === 'resolved') {
          const resultStr = poll.result === 'A' ? poll.teamA : poll.result === 'B' ? poll.teamB : 'Draw';
          controls = `
            <div class="text-[14px] text-[#9c9c9d] px-2 mr-2">Result: <strong class="text-white">${resultStr} (${poll.finalScoreA ?? 0}-${poll.finalScoreB ?? 0})</strong></div>
            <button onclick="window.updatePollStatus('${poll.id}', 'draft')" class="text-[13px] text-[#ffc533] hover:underline px-2" title="Will reverse scores">Re-Open</button>
            <button onclick="window.handleDeletePoll('${poll.id}')" class="text-[13px] text-[#ff6161] hover:underline px-2" title="Will reverse scores">Delete</button>
          `;
        }

        return `
          <div class="bg-[#101111] border border-[#242728] rounded-[8px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="flex gap-2 items-center mb-1">
                ${getBadge(poll.status)}
                <span class="text-[#9c9c9d] text-[13px]">${new Date(poll.closeTime).toLocaleString()}</span>
              </div>
              <div class="text-[16px] text-white font-medium">${poll.teamA} vs ${poll.teamB}</div>
            </div>
            <div class="flex flex-wrap gap-2 justify-end">
              ${controls}
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = html;
      attachCursorEvents();
    }

    function renderAdminQuizzes() {
      const container = document.getElementById('admin-quizzes-list');

      if (state.quizzes.length === 0) {
        container.innerHTML = `<div class="text-[#6a6b6c] text-[14px]">No trivia created yet.</div>`;
        return;
      }

      const html = state.quizzes.map(quiz => {
        return `
          <div class="bg-[#101111] border border-[#242728] rounded-[8px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="text-[15px] text-white font-medium mb-1 line-clamp-2">${quiz.question}</div>
              <div class="text-[#9c9c9d] text-[12px]">Created: ${new Date(quiz.createdAt).toLocaleDateString()}</div>
            </div>
            <div>
              <button onclick="window.handleDeleteQuiz('${quiz.id}')" class="px-3 py-1.5 border border-[#ff6161]/30 text-[#ff6161] hover:bg-[#ff6161]/10 rounded-[6px] text-[13px] transition-colors whitespace-nowrap">Delete</button>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = html;
      attachCursorEvents();
    }

    function renderAdminParticipants() {
      const container = document.getElementById('admin-participants-list');

      if (state.profiles.length === 0) {
        container.innerHTML = `<div class="text-[#6a6b6c] text-[14px]">No participants found.</div>`;
        return;
      }

      const sortedProfiles = [...state.profiles].sort((a, b) => (b.score || 0) - (a.score || 0));

      const html = sortedProfiles.map((profile, idx) => {
        return `
          <div class="bg-[#101111] border border-[#242728] rounded-[8px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#121212] transition-colors">
            <div class="flex items-center gap-4">
              <div class="w-6 text-center text-[15px] font-bold text-[#6a6b6c]">${idx + 1}</div>
              <div>
                <div class="text-[16px] text-white font-medium">${profile.displayName || 'Unknown'} <span class="text-[#59d499] text-[14px] ml-2 font-bold">${profile.score || 0} pts</span></div>
                <div class="text-[#9c9c9d] text-[13px] mt-1">${profile.email} • ${profile.department || 'No Dept'} • ${profile.year || 'No Year'}</div>
              </div>
            </div>
            <div class="flex flex-wrap gap-2 justify-end">
              <button onclick="window.showParticipantHistoryModal('${profile.id}')" class="btn-secondary !text-[13px] !px-3 !py-1.5">View History</button>
              <button onclick="window.handleEditParticipantScore('${profile.id}')" class="px-3 py-1.5 border border-[#ffc533]/30 text-[#ffc533] hover:bg-[#ffc533]/10 rounded-[6px] text-[13px] transition-colors whitespace-nowrap">Edit Score</button>
              <button onclick="window.handleAdminExportUser('${profile.id}')" class="px-3 py-1.5 border border-[#57c1ff]/30 text-[#57c1ff] hover:bg-[#57c1ff]/10 rounded-[6px] text-[13px] transition-colors whitespace-nowrap">Export</button>
              <button onclick="window.handleAdminDeleteUser('${profile.id}')" class="px-3 py-1.5 border border-[#ff6161]/30 text-[#ff6161] hover:bg-[#ff6161]/10 rounded-[6px] text-[13px] transition-colors whitespace-nowrap">Delete</button>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = html;
      attachCursorEvents();
    }

    window.handleEditParticipantScore = async (userId) => {
      if (!state.user) return;
      const profile = state.profiles.find(p => p.id === userId);
      if (!profile) return;

      const newScoreStr = prompt(`Enter new score for ${profile.displayName}:`, profile.score || 0);
      if (newScoreStr === null || newScoreStr.trim() === '') return;

      const newScore = parseInt(newScoreStr, 10);
      if (isNaN(newScore) || newScore < 0) {
        alert("Invalid score. Please enter a positive number.");
        return;
      }

      try {
        const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'userProfiles', userId);
        await updateDoc(profileRef, { score: newScore });
        await fetchFirestoreData();
      } catch (err) {
        console.error("Error updating score:", err);
        alert("Failed to update score: " + err.message);
      }
    };

    window.handleAdminExportUser = (userId) => {
      const profile = state.profiles.find(p => p.id === userId);
      if (!profile) return;
      window.exportUserData(userId, profile.displayName);
    };

    window.handleAdminDeleteUser = async (userId) => {
      const profile = state.profiles.find(p => p.id === userId);
      if (!profile) return;
      
      const confirmDelete = confirm(`Are you sure you want to PERMANENTLY delete ${profile.displayName} (${profile.email})? This deletes their account and all associated data.`);
      if (!confirmDelete) return;
      
      const confirmExport = confirm("Would you like to export their data to a CSV first?");
      if (confirmExport) {
        window.exportUserData(userId, profile.displayName);
      }
      
      try {
        const btn = typeof event !== 'undefined' ? event.currentTarget : (window.event ? window.event.currentTarget : null);
        const originalText = btn ? btn.textContent : "";
        if (btn) {
          btn.textContent = "Deleting...";
          btn.disabled = true;
        }
        
        const deleteUserFn = httpsCallable(functions, 'deleteUserAccount');
        await deleteUserFn({ appId, userId });
        
        alert(`User ${profile.displayName} deleted successfully.`);
        await fetchFirestoreData();
      } catch (err) {
        console.error("Error deleting user:", err);
        alert("Failed to delete user: " + err.message);
      }
    };

    window.handleAdminResetData = async (resetType) => {
      let message = "";
      if (resetType === 'trivia') message = "PERMANENTLY delete ALL trivia questions and ALL user trivia responses?";
      if (resetType === 'predictions') message = "PERMANENTLY delete ALL matches, polls, predictions, and RESET all user scores to 0?";
      if (resetType === 'all') message = "FACTORY RESET? This will delete ALL polls, trivia, predictions, responses, AND ALL USER ACCOUNTS. Only your admin account will remain.";
      
      if (!confirm(`WARNING: ${message} This action CANNOT BE UNDONE.`)) return;
      if (!confirm("Are you ABSOLUTELY sure?")) return;
      
      try {
        const btn = typeof event !== 'undefined' ? event.currentTarget : (window.event ? window.event.currentTarget : null);
        const originalText = btn ? btn.textContent : "";
        if (btn) {
          btn.textContent = "Processing...";
          btn.disabled = true;
        }
        
        const resetFn = httpsCallable(functions, 'adminResetData');
        await resetFn({ appId, resetType });
        
        alert("Data reset successfully.");
        await fetchFirestoreData();
        
        if (btn) {
          btn.textContent = originalText;
          btn.disabled = false;
        }
      } catch (err) {
        console.error("Error resetting data:", err);
        alert("Failed to reset data: " + err.message);
      }
    };

    window.showParticipantHistoryModal = (userId) => {
      const profile = state.profiles.find(p => p.id === userId);
      if (!profile) return;

      document.getElementById('admin-participant-name').textContent = profile.displayName || 'Unknown';
      document.getElementById('admin-participant-dept').textContent = `${profile.email} - ${profile.department || 'No Dept'} - ${profile.year || 'No Year'}`;

      const predContainer = document.getElementById('admin-participant-predictions');
      const userPreds = state.predictions.filter(p => p.userId === userId).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      if (userPreds.length === 0) {
        predContainer.innerHTML = `<div class="text-[#6a6b6c] text-[13px] py-2">No predictions locked.</div>`;
      } else {
        predContainer.innerHTML = userPreds.map(pred => {
          const poll = state.polls.find(p => p.id === pred.pollId);
          if (!poll) return '';

          let resultBadge = '';
          if (poll.status === 'resolved') {
            const resultMatch = pred.selection === poll.result;
            const scoreMatch = resultMatch && (pred.scoreA === poll.finalScoreA && pred.scoreB === poll.finalScoreB);
            const pointsEarned = scoreMatch ? 4 : (resultMatch ? 1 : 0);

            if (pointsEarned === 4) {
              resultBadge = `<span class="bg-[rgba(89,212,153,0.15)] text-[#59d499] text-[11px] px-2 py-0.5 rounded font-medium">+4 pts</span>`;
            } else if (pointsEarned === 1) {
              resultBadge = `<span class="bg-[rgba(87,193,255,0.15)] text-[#57c1ff] text-[11px] px-2 py-0.5 rounded font-medium">+1 pt</span>`;
            } else {
              resultBadge = `<span class="bg-[rgba(255,97,97,0.15)] text-[#ff6161] text-[11px] px-2 py-0.5 rounded font-medium">0 pts</span>`;
            }
          } else {
            resultBadge = `<span class="bg-[#101111] text-[rgba(255,255,255,0.5)] border border-[#242728] text-[11px] px-2 py-0.5 rounded font-medium">Pending</span>`;
          }

          const selectionText = pred.selection === 'A' ? poll.teamA : pred.selection === 'B' ? poll.teamB : 'Draw';

          return `
            <div class="bg-[#121212] border border-[#242728] rounded-[6px] p-3 flex justify-between items-center text-[13px]">
              <div>
                <div class="text-white font-medium mb-1">${poll.teamA} vs ${poll.teamB}</div>
                <div class="text-[#9c9c9d]">Predicted: <span class="text-white">${selectionText} (${pred.scoreA}-${pred.scoreB})</span></div>
              </div>
              <div>${resultBadge}</div>
            </div>
          `;
        }).join('');
      }

      const quizContainer = document.getElementById('admin-participant-quizzes');
      const userQuizzes = (state.quizResponses || []).filter(q => q.userId === userId).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      if (userQuizzes.length === 0) {
        quizContainer.innerHTML = `<div class="text-[#6a6b6c] text-[13px] py-2">No trivia answered.</div>`;
      } else {
        quizContainer.innerHTML = userQuizzes.map(resp => {
          const quiz = state.quizzes.find(q => q.id === resp.quizId);
          if (!quiz) return '';

          const isCorrect = resp.isCorrect;
          const badge = isCorrect
            ? `<span class="bg-[rgba(89,212,153,0.15)] text-[#59d499] text-[11px] px-2 py-0.5 rounded font-medium">Correct</span>`
            : `<span class="bg-[rgba(255,97,97,0.15)] text-[#ff6161] text-[11px] px-2 py-0.5 rounded font-medium">Wrong</span>`;

          return `
            <div class="bg-[#121212] border border-[#242728] rounded-[6px] p-3 flex justify-between items-center text-[13px]">
              <div class="flex-1 pr-4">
                <div class="text-white font-medium mb-1 line-clamp-1" title="${quiz.question}">${quiz.question}</div>
                <div class="text-[#9c9c9d]">Answered: <span class="text-white">${quiz.options[resp.selectedIndex]}</span></div>
              </div>
              <div class="shrink-0">${badge}</div>
            </div>
          `;
        }).join('');
      }

      const modal = document.getElementById('modal-admin-participant');
      const content = document.getElementById('modal-admin-participant-content');

      modal.classList.remove('pointer-events-none');
      modal.classList.add('opacity-100');
      setTimeout(() => {
        content.classList.remove('scale-95', 'opacity-0');
        content.classList.add('scale-100', 'opacity-100');
      }, 10);
    };

    window.closeParticipantModal = () => {
      const modal = document.getElementById('modal-admin-participant');
      const content = document.getElementById('modal-admin-participant-content');

      content.classList.remove('scale-100', 'opacity-100');
      content.classList.add('scale-95', 'opacity-0');
      setTimeout(() => {
        modal.classList.remove('opacity-100');
        modal.classList.add('pointer-events-none');
      }, 300);
    }

    // --- Actions ---
    window.handleGetStarted = () => {
      if (state.currentUserProfile) {
        window.switchView('dashboard');
      } else if (state.user) {
        window.showProfileModal();
      } else {
        window.showAuthModal();
      }
    };

    window.handleProfileClick = () => {
      if (!state.user) {
        window.showAuthModal();
      } else {
        window.showProfileModal();
      }
    };

    // --- Auth Modals ---
    window.showAuthModal = () => {
      const modal = document.getElementById('modal-auth');
      const content = document.getElementById('modal-auth-content');

      document.getElementById('auth-email').value = '';
      document.getElementById('auth-password').value = '';
      document.getElementById('auth-name').value = '';
      document.getElementById('auth-dept').value = '';
      document.getElementById('auth-year').value = '';
      window.hideAuthError();

      modal.classList.remove('pointer-events-none');
      modal.classList.add('opacity-100');
      setTimeout(() => {
        content.classList.remove('scale-95', 'opacity-0');
        content.classList.add('scale-100', 'opacity-100');
      }, 10);
    };

    window.closeAuthModal = () => {
      const modal = document.getElementById('modal-auth');
      const content = document.getElementById('modal-auth-content');

      content.classList.remove('scale-100', 'opacity-100');
      content.classList.add('scale-95', 'opacity-0');
      setTimeout(() => {
        modal.classList.remove('opacity-100');
        modal.classList.add('pointer-events-none');
      }, 300);
    };

    window.showAuthError = (msg) => {
      const errEl = document.getElementById('auth-error');
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    };

    window.hideAuthError = () => {
      document.getElementById('auth-error').classList.add('hidden');
    };

    window.toggleAuthMode = () => {
      window.hideAuthError();
      state.authMode = state.authMode === 'signin' ? 'signup' : 'signin';

      const title = document.getElementById('auth-title');
      const subtitle = document.getElementById('auth-subtitle');
      const signupFields = document.getElementById('auth-signup-fields');
      const actionBtn = document.getElementById('auth-action-btn');
      const toggleText = document.getElementById('auth-toggle-text');
      const toggleBtn = document.getElementById('auth-toggle-btn');

      if (state.authMode === 'signup') {
        title.textContent = 'Create Account';
        subtitle.textContent = 'Register to start making your predictions.';
        signupFields.classList.remove('hidden');
        actionBtn.textContent = 'Sign Up';
        toggleText.textContent = 'Already have an account?';
        toggleBtn.textContent = 'Sign In';
      } else {
        title.textContent = 'Sign In';
        subtitle.textContent = 'Join the global leaderboard to lock in your predictions.';
        signupFields.classList.add('hidden');
        actionBtn.textContent = 'Sign In';
        toggleText.textContent = 'Don\'t have an account?';
        toggleBtn.textContent = 'Sign Up';
      }
    };

    window.submitAuth = async () => {
      window.hideAuthError();
      const email = document.getElementById('auth-email').value.trim();
      const pwd = document.getElementById('auth-password').value;

      if (!email || !pwd) return window.showAuthError("Please enter email and password.");

      if (state.authMode === 'signin') {
        try {
          await signInWithEmailAndPassword(auth, email, pwd);
          window.closeAuthModal();
        } catch (err) {
          console.error("Email sign-in error:", err);
          if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found') {
            window.showAuthError("You don't have an account. Please sign up.");
          } else {
            window.showAuthError(err.message.replace("Firebase: ", ""));
          }
        }
      } else {
        const name = document.getElementById('auth-name').value.trim();
        const dept = document.getElementById('auth-dept').value;
        const year = document.getElementById('auth-year').value;

        if (!name || !dept || !year) {
          return window.showAuthError("Please fill out Name, Department, and Year.");
        }

        try {
          const userCred = await createUserWithEmailAndPassword(auth, email, pwd);
          const user = userCred.user;

          const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'userProfiles', user.uid);
          await setDoc(profileRef, {
            displayName: name,
            department: dept,
            year: year,
            email: email,
            score: 0,
            isAdmin: false,
            createdAt: new Date().toISOString()
          });

          await fetchFirestoreData();
          window.closeAuthModal();
        } catch (err) {
          console.error("Email sign-up error:", err);
          window.showAuthError(err.message.replace("Firebase: ", ""));
        }
      }
    };

    window.signInWithGoogle = async () => {
      try {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        const user = result.user;
        window.closeAuthModal();

        const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'userProfiles', user.uid);
        const profileSnap = await getDoc(profileRef);

        if (!profileSnap.exists()) {
          document.getElementById('profile-display-name').value = user.displayName || '';
          window.showProfileModal();
        }
      } catch (error) {
        console.error("Google Sign-in Error:", error);
      }
    };

    window.handleSignOut = async () => {
      try {
        await signOut(auth);
        window.closeProfileModal();
        window.switchView('landing');
      } catch (error) {
        console.error("Sign out error:", error);
      }
    };

    window.downloadCSV = (filename, csvContent) => {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    window.exportUserData = (userId, displayName) => {
      const userPreds = state.predictions.filter(p => p.userId === userId);
      const userQuizzes = state.quizResponses.filter(q => q.userId === userId);
      
      let csv = "Type,Poll/Quiz ID,Question/Match,Selection,ScoreA,ScoreB,IsCorrect,Timestamp\n";
      
      userPreds.forEach(pred => {
          const poll = state.polls.find(p => p.id === pred.pollId);
          const matchTitle = poll ? `${poll.teamA} vs ${poll.teamB}` : 'Unknown Match';
          csv += `Prediction,${pred.pollId},"${matchTitle}",${pred.selection},${pred.scoreA},${pred.scoreB},,${pred.timestamp}\n`;
      });
      
      userQuizzes.forEach(resp => {
          const quiz = state.quizzes.find(q => q.id === resp.quizId);
          const qTitle = quiz ? quiz.question.replace(/"/g, '""') : 'Unknown';
          const selectionText = quiz && quiz.options ? quiz.options[resp.selectedIndex].replace(/"/g, '""') : resp.selectedIndex;
          csv += `Trivia,${resp.quizId},"${qTitle}","${selectionText}",,,${resp.isCorrect},${resp.timestamp}\n`;
      });

      window.downloadCSV(`${displayName || 'User'}_data.csv`, csv);
    };

    window.handleDeleteAccount = async () => {
      if (!state.user) return;
      const confirmDelete = confirm("Are you sure you want to PERMANENTLY delete your account and all associated data? This action cannot be undone.");
      if (!confirmDelete) return;

      const exportData = confirm("Would you like to export your prediction and trivia responses to a CSV file before deleting?");
      if (exportData) {
         window.exportUserData(state.user.uid, state.currentUserProfile?.displayName);
      }

      try {
        const deleteUserFn = httpsCallable(functions, 'deleteUserAccount');
        window.showProfileError("Deleting account... please wait.");
        await deleteUserFn({ appId });
        
        // Deletion successful, sign out
        await signOut(auth);
        window.closeProfileModal();
        window.switchView('landing');
        alert("Your account has been deleted successfully.");
      } catch (err) {
        console.error("Delete account error:", err);
        window.showProfileError("Failed to delete account: " + err.message);
      }
    };

    // --- Profile Modal Actions ---
    window.showProfileError = (msg) => {
      const errEl = document.getElementById('profile-error');
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    };

    window.hideProfileError = () => {
      document.getElementById('profile-error').classList.add('hidden');
    };

    window.showProfileModal = () => {
      const modal = document.getElementById('modal-profile');
      const content = document.getElementById('modal-profile-content');
      window.hideProfileError();
      const titleEl = document.getElementById('profile-modal-title');
      const descEl = document.getElementById('profile-modal-desc');

      document.getElementById('profile-tc-check').checked = false;
      const tcContainer = document.getElementById('profile-tc-container');

      if (state.currentUserProfile) {
        titleEl.textContent = 'Edit Profile';
        descEl.textContent = 'Update your leaderboard display details.';
        document.getElementById('profile-display-name').value = state.currentUserProfile.displayName || '';
        document.getElementById('profile-dept').value = state.currentUserProfile.department || '';
        document.getElementById('profile-year').value = state.currentUserProfile.year || '';
        if (tcContainer) tcContainer.classList.add('hidden');
        document.getElementById('profile-tc-check').checked = true;
      } else {
        titleEl.textContent = 'Complete Profile';
        descEl.textContent = 'Required to lock in your predictions.';
        document.getElementById('profile-display-name').value = '';
        document.getElementById('profile-dept').value = '';
        document.getElementById('profile-year').value = '';
        if (tcContainer) tcContainer.classList.remove('hidden');
      }

      modal.classList.remove('pointer-events-none');
      modal.classList.add('opacity-100');
      setTimeout(() => {
        content.classList.remove('scale-95', 'opacity-0');
        content.classList.add('scale-100', 'opacity-100');
        document.getElementById('profile-display-name').focus();
      }, 10);
    };

    window.closeProfileModal = () => {
      const modal = document.getElementById('modal-profile');
      const content = document.getElementById('modal-profile-content');

      content.classList.remove('scale-100', 'opacity-100');
      content.classList.add('scale-95', 'opacity-0');
      setTimeout(() => {
        modal.classList.remove('opacity-100');
        modal.classList.add('pointer-events-none');
      }, 300);
    };

    window.handleSaveProfile = async () => {
      window.hideProfileError();

      const currentUser = auth.currentUser || state.user;
      if (!currentUser) return;

      const newName = document.getElementById('profile-display-name').value.trim();
      const dept = document.getElementById('profile-dept').value;
      const year = document.getElementById('profile-year').value;
      const isChecked = document.getElementById('profile-tc-check').checked;

      if (!newName || !dept || !year) {
        window.showProfileError("Please fill out Name, Department, and Year/Semester.");
        return;
      }
      if (!isChecked) {
        window.showProfileError("You must carefully read and agree to the Contest Rules & Guidelines to proceed.");
        return;
      }

      try {
        const profileRef = doc(db, 'artifacts', appId, 'public', 'data', 'userProfiles', currentUser.uid);

        await setDoc(profileRef, {
          displayName: newName,
          department: dept,
          year: year,
          email: currentUser.email || '',
          score: state.currentUserProfile?.score || 0,
          isAdmin: state.currentUserProfile?.isAdmin || false,
          createdAt: state.currentUserProfile?.createdAt || new Date().toISOString()
        }, { merge: true });

        await fetchFirestoreData();
        window.closeProfileModal();

        if (state.currentView === 'landing') {
          window.switchView('dashboard');
        }
      } catch (err) {
        console.error("Error saving profile:", err);
        window.showProfileError("Failed to save: " + err.message.replace("Firebase: ", ""));
      }
    };

    window.submitPrediction = async (pollId, selection) => {
      if (!state.user) {
        window.showAuthModal();
        return;
      }
      if (!state.currentUserProfile) {
        window.showProfileModal();
        return;
      }

      const scoreAInput = document.getElementById(`pred-scoreA-${pollId}`).value;
      const scoreBInput = document.getElementById(`pred-scoreB-${pollId}`).value;

      if (scoreAInput === '' || scoreBInput === '') {
        alert("Please enter your predicted score before locking in the match outcome!");
        return;
      }

      try {
        const existing = state.predictions.find(p => p.pollId === pollId && p.userId === state.user.uid);
        const predRef = existing
          ? doc(db, 'artifacts', appId, 'public', 'data', 'predictions', existing.id)
          : doc(collection(db, 'artifacts', appId, 'public', 'data', 'predictions'));

        await setDoc(predRef, {
          pollId,
          userId: state.user.uid,
          selection,
          scoreA: parseInt(scoreAInput),
          scoreB: parseInt(scoreBInput),
          timestamp: new Date().toISOString()
        }, { merge: true });

        await fetchFirestoreData();
      } catch (err) {
        console.error("Error predicting:", err);
      }
    };

    window.handleCreatePoll = async () => {
      if (!state.user) return;
      const teamA = document.getElementById('admin-teamA').value;
      const teamB = document.getElementById('admin-teamB').value;
      const closeTime = document.getElementById('admin-closeTime').value;

      if (!teamA || !teamB || !closeTime) return;

      try {
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'polls'), {
          teamA,
          teamB,
          closeTime: new Date(closeTime).getTime(),
          status: 'draft',
          createdAt: new Date().toISOString()
        });

        document.getElementById('admin-teamA').value = '';
        document.getElementById('admin-teamB').value = '';
        document.getElementById('admin-closeTime').value = '';

        await fetchFirestoreData();
      } catch (err) {
        console.error("Error creating poll:", err);
      }
    };

    window.updatePollStatus = async (pollId, status) => {
      if (!state.user) return;
      const poll = state.polls.find(p => p.id === pollId);
      if (!poll) return;

      if (poll.status === 'resolved' && status !== 'resolved') {
        const confirmEdit = prompt(`DANGER: This match was already resolved. Re-opening it will REVERSE the points for anyone who won. Type "EDIT" to confirm.`);
        if (confirmEdit !== 'EDIT') return;
      }

      try {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'polls', pollId), { status, result: null, finalScoreA: null, finalScoreB: null });
        await fetchFirestoreData();
      } catch (err) {
        console.error("Error updating poll:", err);
      }
    };

    window.handleDeletePoll = async (pollId) => {
      if (!state.user) return;
      const poll = state.polls.find(p => p.id === pollId);
      if (!poll) return;

      const msg = poll.status === 'resolved'
        ? `DANGER: This match was resolved. Deleting it will REVERSE points for anyone who won. Type "DELETE" to confirm.`
        : `Are you sure you want to delete this match? Type "DELETE" to confirm.`;

      const confirmDelete = prompt(msg);
      if (confirmDelete !== "DELETE") return;

      try {
        const pollRef = doc(db, 'artifacts', appId, 'public', 'data', 'polls', pollId);
        await deleteDoc(pollRef);

        await fetchFirestoreData();
      } catch (err) {
        console.error("Error deleting poll:", err);
        alert("Error deleting poll: " + err.message);
      }
    };

    window.resolvePoll = async (pollId, winningSelection) => {
      if (!state.user) return;

      const scoreAInput = document.getElementById(`admin-resA-${pollId}`).value;
      const scoreBInput = document.getElementById(`admin-resB-${pollId}`).value;

      if (scoreAInput === '' || scoreBInput === '') {
        alert("Please enter the final match score before resolving the winner.");
        return;
      }

      const finalScoreA = parseInt(scoreAInput);
      const finalScoreB = parseInt(scoreBInput);

      try {
        const pollRef = doc(db, 'artifacts', appId, 'public', 'data', 'polls', pollId);
        await updateDoc(pollRef, {
          status: 'resolved',
          result: winningSelection,
          finalScoreA: finalScoreA,
          finalScoreB: finalScoreB
        });

        await fetchFirestoreData();
      } catch (err) {
        console.error("Error resolving poll:", err);
        alert("Error resolving poll: " + err.message);
      }
    };

    window.addQuizOption = () => {
      const container = document.getElementById('admin-quiz-options-container');
      const count = container.querySelectorAll('.quiz-option-row').length;

      const div = document.createElement('div');
      div.className = "flex items-center gap-2 quiz-option-row";
      div.innerHTML = `
        <input type="text" class="input-field flex-1 quiz-option-input" placeholder="Option ${count + 1}" oninput="window.updateQuizCorrectSelect()">
        <button type="button" onclick="window.removeQuizOption(this)" class="text-red-500 hover:text-red-400 font-bold px-2">&times;</button>
      `;
      container.appendChild(div);
      window.updateQuizCorrectSelect();
    };

    window.removeQuizOption = (btn) => {
      const row = btn.closest('.quiz-option-row');
      row.remove();
      const inputs = document.querySelectorAll('.quiz-option-input');
      inputs.forEach((input, idx) => {
        input.placeholder = `Option ${idx + 1}`;
      });
      window.updateQuizCorrectSelect();
    };

    window.updateQuizCorrectSelect = () => {
      const select = document.getElementById('admin-quiz-correct');
      const currentValue = select.value;
      const inputs = document.querySelectorAll('.quiz-option-input');

      select.innerHTML = '';
      inputs.forEach((input, idx) => {
        const optionText = input.value.trim() || `Option ${idx + 1}`;
        const option = document.createElement('option');
        option.value = idx;
        option.textContent = `${optionText} is correct`;
        select.appendChild(option);
      });

      if (currentValue < inputs.length) {
        select.value = currentValue;
      }
    };

    window.handleCreateQuiz = async () => {
      if (!state.user) return;

      const q = document.getElementById('admin-quiz-q').value.trim();
      const inputs = Array.from(document.querySelectorAll('.quiz-option-input'));
      const options = inputs.map(input => input.value.trim());
      const correctIdx = parseInt(document.getElementById('admin-quiz-correct').value);

      if (!q || options.some(opt => !opt) || options.length < 2) {
        alert("Please fill out the question and provide at least 2 options.");
        return;
      }

      try {
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'quizzes'), {
          question: q,
          options: options,
          correctOptionIndex: correctIdx,
          createdAt: new Date().toISOString()
        });

        document.getElementById('admin-quiz-q').value = '';
        const container = document.getElementById('admin-quiz-options-container');
        container.innerHTML = `
          <div class="flex items-center gap-2 quiz-option-row">
            <input type="text" class="input-field flex-1 quiz-option-input" placeholder="Option 1" oninput="window.updateQuizCorrectSelect()">
          </div>
          <div class="flex items-center gap-2 quiz-option-row">
            <input type="text" class="input-field flex-1 quiz-option-input" placeholder="Option 2" oninput="window.updateQuizCorrectSelect()">
            <button type="button" onclick="window.removeQuizOption(this)" class="text-red-500 hover:text-red-400 font-bold px-2">&times;</button>
          </div>
        `;
        window.updateQuizCorrectSelect();

        await fetchFirestoreData();
      } catch (err) {
        console.error("Error creating quiz:", err);
      }
    };

    window.handleDeleteQuiz = async (quizId) => {
      if (!state.user) return;
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'quizzes', quizId));
        await fetchFirestoreData();
      } catch (err) {
        console.error("Error deleting quiz:", err);
      }
    };

    setInterval(() => {
      const now = new Date();
      let needsRender = false;
      state.polls.forEach(p => {
        if (p.status === 'published' && new Date(p.closeTime) < now) {
          needsRender = true;
        }
      });
      if (needsRender && state.currentView === 'dashboard') {
        renderMatches();
      }
    }, 60000);

    // --- RSS News Fetcher ---
    window.fetchAndRenderNews = async () => {
      const newsContainer = document.getElementById('landing-news-list');
      if (!newsContainer) return;

      function stripHtml(html) {
        let tmp = document.createElement("DIV");
        tmp.innerHTML = html;
        return tmp.textContent || tmp.innerText || "";
      }

      function renderNews(articles) {
        newsContainer.innerHTML = articles.map((article, idx) => {
          const date = new Date(article.pubDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
          const cleanDesc = stripHtml(article.description).trim();

          return `
            <a href="${article.link}" target="_blank" rel="noopener noreferrer" class="bg-[#0d0d0d]/80 backdrop-blur-sm border border-[#242728] rounded-[10px] overflow-hidden flex flex-col hover:border-[#434345] transition-all transform hover:-translate-y-1 duration-300 group cursor-pointer shadow-lg hover:shadow-2xl">
              <div class="p-5 flex-1 flex flex-col">
                <div class="text-[#6a6b6c] text-[12px] font-medium mb-2">${date} • ${article.sourceName}</div>
                <h3 class="text-white text-[15px] font-medium leading-[1.4] mb-2 line-clamp-2">${article.title}</h3>
                <p class="text-[#9c9c9d] text-[13px] leading-[1.5] line-clamp-2 mb-4 flex-1">${cleanDesc}</p>
                <div class="text-[#57c1ff] text-[13px] font-medium mt-auto group-hover:underline">Read full story &rarr;</div>
              </div>
            </a>
          `;
        }).join('');

        attachCursorEvents();
      }

      const RSS_FEED_URL = "https://news.google.com/rss/search?q=FIFA+World+Cup+2026&hl=en-IN&gl=IN&ceid=IN:en";
      const API_URL = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(RSS_FEED_URL)}`;

      const CACHE_KEY = 'rss_fifa_cache';
      const TIME_KEY = 'rss_fifa_timestamp';
      const CACHE_DURATION_MS = 20 * 60 * 60 * 1000;
      const now = Date.now();

      const cachedData = localStorage.getItem(CACHE_KEY);
      const cachedTime = localStorage.getItem(TIME_KEY);

      if (cachedData && cachedTime && (now - parseInt(cachedTime)) < CACHE_DURATION_MS) {
        renderNews(JSON.parse(cachedData));
        return;
      }

      try {
        newsContainer.innerHTML = `<div class="text-[#9c9c9d] text-[14px] py-4 col-span-full">Fetching latest news via RSS...</div>`;
        const response = await fetch(API_URL);
        const data = await response.json();

        if (data.status === 'ok' && data.items && data.items.length > 0) {
          const articles = data.items.slice(0, 4).map(item => ({
            ...item,
            sourceName: data.feed.title || "Football News"
          }));
          localStorage.setItem(CACHE_KEY, JSON.stringify(articles));
          localStorage.setItem(TIME_KEY, now.toString());
          renderNews(articles);
        } else {
          newsContainer.innerHTML = `<div class="text-[#9c9c9d] text-[14px] py-4 col-span-full border border-[#242728] rounded-[8px] bg-[#0d0d0d] text-center">No recent news found.</div>`;
        }
      } catch (error) {
        console.error("RSS Fetch Error:", error);
        newsContainer.innerHTML = `<div class="text-[#ff6161] text-[14px] py-4 col-span-full border border-[#ff6161]/20 bg-[#ff6161]/10 rounded-[8px] px-4">Unable to load news feed. Please try again later.</div>`;
      }
    };

    window.setupLiveHubListener = () => {
      const db = getFirestore();
      // Using 'liveStats' collection, 'WC' document
      const wcDocRef = doc(db, 'liveStats', 'WC');

      onSnapshot(wcDocRef, (docSnap) => {
        if (!docSnap.exists()) {
          console.log("No live hub data yet.");
          return;
        }

        const data = docSnap.data();
        const nextMatches = data.nextMatches || [];
        const recentMatches = data.recentMatches || [];
        const standings = data.standings || [];
        const scorers = data.scorers || [];

        // 1. Next Matches UI
        const nextContainer = document.getElementById('livehub-next');
        if (nextContainer) {
          if (nextMatches.length === 0) {
            nextContainer.innerHTML = `<div class="px-6 py-8 text-center text-[#9c9c9d] text-[14px]">No upcoming matches found.</div>`;
          } else {
            nextContainer.innerHTML = nextMatches.map(m => `
                  <div class="px-5 py-4 hover:bg-[#121212] transition-colors flex items-center justify-between">
                     <div class="flex flex-col gap-1 w-1/3">
                        <span class="text-[#6a6b6c] text-[12px] uppercase tracking-wider font-medium">${m.date}</span>
                     </div>
                     <div class="flex-1 flex flex-col items-center gap-1">
                        <div class="flex items-center gap-3">
                           <span class="text-white font-medium text-[14px] w-24 text-right truncate" title="${m.teams[0]}">${m.teams[0]}</span>
                           <span class="text-[#9c9c9d] text-[12px] px-2 py-0.5 rounded border border-[#242728] bg-[#101111] font-mono">${m.score || 'vs'}</span>
                           <span class="text-white font-medium text-[14px] w-24 text-left truncate" title="${m.teams[1]}">${m.teams[1]}</span>
                        </div>
                     </div>
                     <div class="w-1/4 text-right">
                        ${m.odds ? `<span class="text-[#d3d3d4] text-[12px] bg-[#101111] px-2 py-1 rounded-[4px] border border-[#242728]">${m.odds}</span>` : ''}
                     </div>
                  </div>
                `).join('');
          }
        }

        // 2. Recent Matches UI
        const recentContainer = document.getElementById('livehub-recent');
        if (recentContainer) {
          if (recentMatches.length === 0) {
            recentContainer.innerHTML = `<div class="px-6 py-8 text-center text-[#9c9c9d] text-[14px]">No recent matches available.</div>`;
          } else {
            recentContainer.innerHTML = recentMatches.map(m => `
                  <div class="px-5 py-4 hover:bg-[#121212] transition-colors flex items-center justify-between">
                     <div class="flex flex-col gap-1 w-1/3">
                        <span class="text-[#6a6b6c] text-[12px] uppercase tracking-wider font-medium">${m.date}</span>
                     </div>
                     <div class="flex-1 flex flex-col items-center gap-1">
                        <div class="flex items-center gap-3">
                           <span class="text-[#cdcdcd] font-medium text-[14px] w-24 text-right truncate" title="${m.teams[0]}">${m.teams[0]}</span>
                           <span class="text-white text-[14px] px-2 py-0.5 rounded border border-[#242728] bg-[#101111] font-mono font-bold">${m.score}</span>
                           <span class="text-[#cdcdcd] font-medium text-[14px] w-24 text-left truncate" title="${m.teams[1]}">${m.teams[1]}</span>
                        </div>
                     </div>
                  </div>
                `).join('');
          }
        }

        // 3. Standings UI
        const standingsContainer = document.getElementById('livehub-standings');
        if (standingsContainer) {
          if (standings.length === 0) {
            standingsContainer.innerHTML = `<tr><td colspan="7" class="px-6 py-8 text-center text-[#9c9c9d] text-[14px]">Standings will appear here after matches begin.</td></tr>`;
          } else {
            standingsContainer.innerHTML = standings.map((s, idx) => `
                  <tr class="hover:bg-[#121212] transition-colors">
                     <td class="px-5 py-3 text-[#9c9c9d] font-medium text-center">${s.pos || (idx + 1)}</td>
                     <td class="px-5 py-3 text-white font-medium">${s.teamName}</td>
                     <td class="px-5 py-3 text-[#d3d3d4] text-center">${s.matches}</td>
                     <td class="px-5 py-3 text-[#6a6b6c] text-center whitespace-nowrap text-[12px]">${s.diff}</td> <!-- using diff col for wdl string from scraper if needed or just blank -->
                     <td class="px-5 py-3 text-[#d3d3d4] text-center hidden sm:table-cell">${s.goals}</td>
                     <td class="px-5 py-3 text-[#d3d3d4] text-center hidden sm:table-cell">${s.diff}</td>
                     <td class="px-5 py-3 text-white font-bold text-center">${s.points}</td>
                  </tr>
                `).join('');
          }
        }

        // 4. Scorers UI
        const scorersContainer = document.getElementById('livehub-scorers');
        if (scorersContainer) {
          if (scorers.length === 0) {
            scorersContainer.innerHTML = `<tr><td colspan="3" class="px-6 py-8 text-center text-[#9c9c9d] text-[14px]">Top scorers will be updated shortly.</td></tr>`;
          } else {
            scorersContainer.innerHTML = scorers.map(s => `
                  <tr class="hover:bg-[#121212] transition-colors">
                     <td class="px-5 py-3 text-white font-medium">${s.name}</td>
                     <td class="px-5 py-3 text-[#6a6b6c] hidden sm:table-cell">${s.team}</td>
                     <td class="px-5 py-3 text-white font-bold text-center bg-[#101111]/50">${s.goals}</td>
                  </tr>
                `).join('');
          }
        }

        // Also update the landing page live scores widget if it exists
        const landingWidget = document.getElementById('landing-live-scores');
        if (landingWidget) {
          const displayMatches = recentMatches.length > 0 ? recentMatches : nextMatches;
          if (displayMatches.length > 0) {
            landingWidget.innerHTML = displayMatches.slice(0, 4).map(m => `
                    <div class="bg-[#101111]/80 backdrop-blur-sm border border-[#242728] rounded-[8px] p-5 flex items-center justify-between hover:bg-[#121212] transition-all transform hover:-translate-y-0.5 duration-200 mt-3 shadow-md hover:shadow-xl">
                    <div class="flex-1 flex justify-end items-center gap-3 overflow-hidden">
                        <span class="text-white font-medium text-[16px] truncate max-w-[120px] md:max-w-[150px]" title="${m.teams[0]}">${m.teams[0]}</span>
                    </div>
                    
                    <div class="w-[120px] flex flex-col items-center justify-center border-x border-[#242728] mx-3 px-2">
                        <div class="text-[20px] md:text-[24px] font-bold text-white tracking-widest">${m.score || 'vs'}</div>
                        <span class="text-[#6a6b6c] text-[10px] font-medium uppercase tracking-widest mt-1 text-center leading-tight whitespace-normal">${m.date}</span>
                    </div>

                    <div class="flex-1 flex justify-start items-center gap-3 overflow-hidden">
                        <span class="text-white font-medium text-[16px] truncate max-w-[120px] md:max-w-[150px]" title="${m.teams[1]}">${m.teams[1]}</span>
                    </div>
                    </div>
                `).join('');
          } else {
            landingWidget.innerHTML = `<div class="text-[#9c9c9d] text-[14px] py-4 text-center border border-[#242728] rounded-[8px] bg-[#0d0d0d]">No matches found.</div>`;
          }
        }

        // Animate sync badge
        const syncBadge = document.getElementById('livehub-last-updated');
        if (syncBadge) {
          syncBadge.innerText = 'Synced Just Now';
          setTimeout(() => { syncBadge.innerText = 'Live Sync Active'; }, 3000);
        }
      });
    };

    function attachCursorEvents() {
      const ring = document.getElementById('custom-cursor-ring');
      const interactiveElements = document.querySelectorAll('button, a, input, select, .cursor-pointer, .quiz-btn');
      interactiveElements.forEach(el => {
        el.addEventListener('mouseenter', () => ring.classList.add('hovering'));
        el.addEventListener('mouseleave', () => ring.classList.remove('hovering'));
      });
    }

    document.addEventListener('DOMContentLoaded', () => {
      window.setupLiveHubListener();
      window.fetchAndRenderNews();

      if (typeof flatpickr !== 'undefined') {
        flatpickr("#admin-closeTime", {
          enableTime: true,
          dateFormat: "Y-m-d\\TH:i",
          time_24hr: false,
          minDate: "today"
        });
      }
    });


  