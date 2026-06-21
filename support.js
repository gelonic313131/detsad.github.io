(function () {
  var STORAGE_KEY_THREADS = 'mbouApelsinSupportThreads';
  var LEGACY_KEYS = {
    student: 'mbouApelsinSupportChatStudent',
    teacher: 'mbouApelsinSupportChatTeacher'
  };
  var AUTO_REPLY = 'Сообщение получено. В рабочее время с вами свяжется оператор. Если речь о взломе или доступе к аккаунту — смените пароль после восстановления доступа и не передавайте данные третьим лицам.';

  function loadThreads() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_THREADS);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveThreads(threads) {
    try {
      localStorage.setItem(STORAGE_KEY_THREADS, JSON.stringify(threads));
    } catch (e) {}
  }

  function threadIdForUser(user) {
    if (!user) return 'guest_unknown';
    return String(user.role || 'user') + '_' + String(user.id || user.login || 'unknown');
  }

  function roleLabel(role) {
    if (role === 'student') return 'Ученик';
    if (role === 'teacher') return 'Воспитатель';
    if (role === 'admin') return 'Администратор';
    return 'Пользователь';
  }

  function groupLabel(group) {
    if (group === 'yasel') return 'Ясельная';
    if (group === 'middle') return 'Средняя';
    if (group === 'senior') return 'Старшая';
    return group || '';
  }

  function normalizeThread(user, existing) {
    var now = Date.now();
    var thread = existing || {
      id: threadIdForUser(user),
      createdAt: now,
      messages: []
    };
    thread.userId = user && user.id;
    thread.userLogin = user && user.login;
    thread.userName = user && user.fullName ? user.fullName : 'Пользователь';
    thread.userRole = user && user.role ? user.role : 'user';
    thread.userGroup = user && user.group ? user.group : '';
    thread.updatedAt = thread.updatedAt || now;
    thread.messages = Array.isArray(thread.messages) ? thread.messages : [];
    return thread;
  }

  function findThreadIndex(threads, threadId) {
    for (var i = 0; i < threads.length; i += 1) {
      if (threads[i] && threads[i].id === threadId) return i;
    }
    return -1;
  }

  function getOrCreateThread(threads, user) {
    var id = threadIdForUser(user);
    var index = findThreadIndex(threads, id);
    if (index === -1) {
      threads.push(normalizeThread(user));
      return threads[threads.length - 1];
    }
    threads[index] = normalizeThread(user, threads[index]);
    return threads[index];
  }

  function migrateLegacyMessages(user) {
    if (!user || !LEGACY_KEYS[user.role]) return;
    var legacyKey = LEGACY_KEYS[user.role];
    var legacyMessages = [];
    try {
      var raw = localStorage.getItem(legacyKey);
      legacyMessages = raw ? JSON.parse(raw) : [];
    } catch (e) {
      legacyMessages = [];
    }
    if (!Array.isArray(legacyMessages) || !legacyMessages.length) return;

    var threads = loadThreads();
    var thread = getOrCreateThread(threads, user);
    if (!thread.messages.length) {
      thread.messages = legacyMessages.map(function (msg) {
        return {
          role: msg.role === 'support' ? 'support' : 'user',
          text: msg.text || '',
          authorName: msg.authorHint || user.fullName || 'Пользователь',
          createdAt: msg.createdAt || Date.now()
        };
      });
      thread.updatedAt = thread.messages[thread.messages.length - 1].createdAt || Date.now();
      saveThreads(threads);
    }
    try {
      localStorage.removeItem(legacyKey);
    } catch (e) {}
  }

  function getThreadForUser(user) {
    migrateLegacyMessages(user);
    var threads = loadThreads();
    var thread = getOrCreateThread(threads, user);
    saveThreads(threads);
    return thread;
  }

  function addUserMessage(user, text) {
    var t = (text || '').trim();
    if (!t) return null;
    migrateLegacyMessages(user);
    var threads = loadThreads();
    var thread = getOrCreateThread(threads, user);
    thread.messages.push({
      role: 'user',
      text: t,
      authorName: user && user.fullName ? user.fullName : 'Пользователь',
      createdAt: Date.now()
    });
    thread.updatedAt = Date.now();
    saveThreads(threads);
    return thread;
  }

  function addAutoReply(user) {
    var threads = loadThreads();
    var thread = getOrCreateThread(threads, user);
    thread.messages.push({
      role: 'support',
      text: AUTO_REPLY,
      authorName: 'Автоответчик',
      createdAt: Date.now()
    });
    thread.updatedAt = Date.now();
    saveThreads(threads);
    return thread;
  }

  function addAdminReply(threadId, adminUser, text) {
    var t = (text || '').trim();
    if (!t) return null;
    var threads = loadThreads();
    var index = findThreadIndex(threads, threadId);
    if (index === -1) return null;
    threads[index].messages.push({
      role: 'admin',
      text: t,
      authorName: adminUser && adminUser.fullName ? adminUser.fullName : 'Администратор',
      createdAt: Date.now()
    });
    threads[index].updatedAt = Date.now();
    saveThreads(threads);
    return threads[index];
  }

  function clearUserThread(user) {
    var threads = loadThreads();
    var id = threadIdForUser(user);
    var index = findThreadIndex(threads, id);
    if (index !== -1) {
      threads[index].messages = [];
      threads[index].updatedAt = Date.now();
      saveThreads(threads);
    }
    try {
      if (LEGACY_KEYS[user && user.role]) localStorage.removeItem(LEGACY_KEYS[user.role]);
      localStorage.removeItem('mbouApelsinParentChat');
    } catch (e) {}
  }

  function formatTime(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return '';
    }
  }

  function renderMessages(container, messages, options) {
    var opts = options || {};
    container.innerHTML = '';
    if (!messages || !messages.length) {
      var p = document.createElement('p');
      p.className = 'chat-placeholder';
      p.textContent = opts.emptyText || 'Чат пуст. Выберите быстрый вариант или напишите сообщение ниже.';
      container.appendChild(p);
      return;
    }
    messages.forEach(function (msg) {
      var wrapper = document.createElement('div');
      var isSupport = msg.role === 'support' || msg.role === 'admin';
      wrapper.className = 'chat-message-line' + (isSupport ? ' chat-message-line--support' : ' chat-message-line--user');
      var header = document.createElement('div');
      header.className = 'chat-message-header';
      if (msg.role === 'admin') {
        header.textContent = 'Администратор';
      } else if (msg.role === 'support') {
        header.textContent = 'Поддержка (автоответчик)';
      } else {
        header.textContent = opts.userHeader || 'Вы';
      }
      var time = formatTime(msg.createdAt);
      if (time) header.textContent += ' · ' + time;
      var text = document.createElement('div');
      text.textContent = msg.text;
      wrapper.appendChild(header);
      wrapper.appendChild(text);
      container.appendChild(wrapper);
    });
    container.scrollTop = container.scrollHeight;
  }

  window.MbouSupport = {
    addAdminReply: addAdminReply,
    addAutoReply: addAutoReply,
    addUserMessage: addUserMessage,
    clearUserThread: clearUserThread,
    formatTime: formatTime,
    getThreadForUser: getThreadForUser,
    groupLabel: groupLabel,
    loadThreads: loadThreads,
    renderMessages: renderMessages,
    roleLabel: roleLabel,
    saveThreads: saveThreads,
    threadIdForUser: threadIdForUser
  };
})();
