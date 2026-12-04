(() => {
  // Reset the local report demo without clearing the rest of the browser's preview data.
  const previewUrl = new URL(location.href);
  if (['localhost', '127.0.0.1', '[::1]'].includes(previewUrl.hostname) && previewUrl.searchParams.has('reset-report-test')) {
    try {
      localStorage.removeItem('otherside-block-claudia');
      localStorage.removeItem('otherside-reported-claudia');
      const savedChatSettings = JSON.parse(localStorage.getItem('otherside-chat-settings') || '{}');
      if (savedChatSettings?.claudia?.blocked) {
        delete savedChatSettings.claudia.blocked;
        localStorage.setItem('otherside-chat-settings', JSON.stringify(savedChatSettings));
      }
    } catch {}
    previewUrl.searchParams.delete('reset-report-test');
    history.replaceState(history.state, '', previewUrl);
  }
  const portfolioAnchors = new Set([
    '#main', '#nebulae', '#site-menu', '#the-otherside', '#title-lets-talk',
    '#title-nebulae', '#title-otherside', '#title-work-intro',
  ]);
  const profilePage = document.getElementById('profile');
  const peoplePage = document.getElementById('people');
  const tabs = [...document.querySelectorAll('[data-filter]')];
  const sections = [...document.querySelectorAll('[data-section]')];
  const query = document.getElementById('profile-query');
  const postFilters = [...document.querySelectorAll('[data-post-filter]')];
  const collectionFilters = [...document.querySelectorAll('[data-collection-filter]')];
  const collectionsToolbar = document.getElementById('collections-toolbar');
  const collectionsEmpty = document.querySelector('.collections-empty');
  const spaceFilters = [...document.querySelectorAll('[data-space-filter]')];
  const spacesToolbar = document.getElementById('spaces-toolbar');
  const spacesEmpty = document.querySelector('.spaces-empty');
  const postToolbar = document.querySelector('.post-toolbar');
  const postEmpty = document.querySelector('.post-empty');
  const posts = [...document.querySelectorAll('.post')].sort((a, b) => b.dataset.published.localeCompare(a.dataset.published));
  const feed = document.getElementById('posts');
  posts.forEach(post => feed.append(post));
  let masonryFrame;
  let previousColumnCount;
  function layoutPosts() {
    cancelAnimationFrame(masonryFrame);
    masonryFrame = requestAnimationFrame(() => {
      if (feed.hidden || !feed.getClientRects().length) return;
      const visiblePosts = [...feed.querySelectorAll('.post:not([hidden])')];
      const styles = getComputedStyle(feed);
      const columnCount = Number(styles.getPropertyValue('--post-columns'));
      const gap = parseFloat(styles.columnGap);
      // Clear coordinates before measuring across a breakpoint so old columns cannot become implicit tracks.
      if (columnCount !== previousColumnCount) {
        for (const post of posts) {
          post.style.removeProperty('grid-column');
          post.style.removeProperty('grid-row');
        }
        previousColumnCount = columnCount;
      }
      feed.classList.toggle('masonry-ready', visiblePosts.length > 0);
      const heights = visiblePosts.map(post => Math.ceil(post.getBoundingClientRect().height));
      const columnEnds = Array(columnCount).fill(0);
      const placedColumns = new Map();
      visiblePosts.forEach((post, index) => {
        const anchorColumn = placedColumns.get(post.dataset.stackAfter);
        const column = anchorColumn ?? columnEnds.indexOf(Math.min(...columnEnds));
        post.style.gridColumn = String(column + 1);
        post.style.gridRow = `${columnEnds[column] + 1} / span ${heights[index]}`;
        columnEnds[column] += heights[index] + Math.round(gap);
        placedColumns.set(post.id, column);
      });
    });
  }
  const postObserver = new ResizeObserver(layoutPosts);
  posts.forEach(post => postObserver.observe(post.querySelector('.post-inner')));
  window.addEventListener('resize', layoutPosts);
  let postType = 'all';
  let collectionType = 'all';
  let spaceType = 'all';
  spaceFilters.forEach(button => button.addEventListener('click', () => {
    spaceType = button.dataset.spaceFilter;
    render();
  }));
  collectionFilters.forEach(button => button.addEventListener('click', () => {
    collectionType = button.dataset.collectionFilter;
    render();
  }));
  const updateCardGroups = {
    collections: setupCardViews(collectionsToolbar, collectionFilters, 'collections', 'collection'),
    spaces: setupCardViews(spacesToolbar, spaceFilters, 'spaces', 'space'),
  };
  function setupCardViews(toolbar, filters, sectionId, type) {
    const views = [...toolbar.querySelectorAll('[data-card-view]')];
    const grid = document.querySelector(`#${sectionId} .collections-grid`);
    const cards = [...grid.querySelectorAll('.collection-item')];
    const groups = new Map();
    views.forEach(button => button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      const compact = button.dataset.cardView === 'compact';
      if (compact && !groups.size) {
        for (const filter of filters.slice(1)) {
          const group = document.createElement('section');
          group.className = 'collection-group';
          const heading = document.createElement('h2');
          heading.textContent = filter.textContent;
          const items = document.createElement('div');
          items.className = 'collection-pills';
          group.append(heading, items);
          groups.set(filter.dataset[`${type}Filter`], { group, items });
        }
      }
      if (compact) {
        for (const card of cards) {
          groups.get(card.dataset[`${type}Category`]).items.append(card);
          card.removeAttribute('tabindex');
        }
        grid.replaceChildren(...Array.from(groups.values(), ({ group }) => group));
      } else {
        grid.replaceChildren(...cards);
        for (const card of cards) card.tabIndex = 0;
      }
      grid.classList.toggle('is-compact', compact);
      views.forEach(control => control.setAttribute('aria-pressed', String(control === button)));
      render();
    }));
    return () => {
      for (const { group, items } of groups.values()) {
        group.hidden = !items.querySelector('.collection-item:not([hidden])');
      }
    };
  }
  postFilters.forEach(button => button.addEventListener('click', () => {
    postType = button.dataset.postFilter;
    render();
  }));
  const sortSelect = document.getElementById('post-sort');
  sortSelect.addEventListener('pointerdown', () => sortSelect.setAttribute('data-pointer-focus', ''));
  sortSelect.addEventListener('keydown', () => sortSelect.removeAttribute('data-pointer-focus'));
  sortSelect.addEventListener('blur', () => sortSelect.removeAttribute('data-pointer-focus'));
  document.getElementById('post-sort').addEventListener('change', event => {
    const sorted = event.target.value === 'oldest' ? [...posts].reverse() : posts;
    sorted.forEach(post => feed.append(post));
    layoutPosts();
  });
  function render() {
    // Old portfolio bookmarks use fragments on the former homepage.
    const { pathname, search, hash: fragment } = location;
    if (portfolioAnchors.has(fragment) || (pathname === '/index.html' && !fragment)) {
      location.replace(`/work/${search}${fragment}`);
      return;
    }
    const hash = location.hash.slice(1);
    const requested = hash === 'media' ? 'spaces' : hash || 'posts';
    const showPeople = requested === 'people';
    const selected = requested === 'messages' || requested.startsWith('messages/') ? 'messages' : tabs.some(tab => tab.dataset.filter === requested) ? requested : 'posts';
    profilePage.hidden = showPeople || selected === 'messages';
    peoplePage.hidden = !showPeople;
    document.getElementById('messages').hidden = selected !== 'messages';
    const term = selected === 'messages' ? '' : query.value.trim().toLowerCase();
    for (const tab of tabs) {
      if (tab.dataset.filter === selected) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    postToolbar.hidden = selected !== 'posts';
    collectionsToolbar.hidden = selected !== 'collections';
    spacesToolbar.hidden = selected !== 'spaces';
    document.querySelectorAll('.rail nav a').forEach(link => {
      const activeRoute = selected === 'messages' ? '#messages' : '#profile';
      const active = !showPeople && link.getAttribute('href') === activeRoute;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (showPeople || selected === 'messages') return;
    layoutPosts();
    postFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.postFilter === postType)));
    collectionFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.collectionFilter === collectionType)));
    spaceFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.spaceFilter === spaceType)));
    let matches = 0;
    for (const section of sections) {
      const cards = [...section.querySelectorAll('.post, .collection-item, .space-item')];
      let visible = 0;
      for (const card of cards) {
        const text = [card.textContent, card.querySelector('img')?.alt, card.dataset.collectionCategory, card.dataset.spaceCategory].join(' ');
        const wrongType = selected === 'posts' && card.matches('.post') && postType !== 'all' && card.dataset.postType !== postType;
        const wrongCollection = selected === 'collections' && card.matches('.collection-item') && collectionType !== 'all' && card.dataset.collectionCategory !== collectionType;
        const wrongSpace = selected === 'spaces' && card.matches('.space-item') && spaceType !== 'all' && card.dataset.spaceCategory !== spaceType;
        card.hidden = wrongType || wrongCollection || wrongSpace || (Boolean(term) && !text.toLowerCase().includes(term));
        if (!card.hidden) visible++;
      }
      section.hidden = term ? (cards.length ? visible === 0 : true) : section.dataset.section !== selected;
      if (section.id === 'posts' && selected === 'posts') {
        section.hidden = false;
        postEmpty.hidden = visible > 0;
        postEmpty.textContent = term ? 'No posts match your search and filter.' : `No ${postType === 'photo' ? 'photo' : postType === 'video' ? 'video' : ''} posts yet.`;
      }
      if (section.id === 'collections') {
        if (selected === 'collections') section.hidden = false;
        collectionsEmpty.hidden = visible > 0;
        collectionsEmpty.textContent = term ? 'No items match your search and filter.' : 'No items in this category yet.';
      }
      if (section.id === 'spaces') {
        if (selected === 'spaces') section.hidden = false;
        spacesEmpty.hidden = visible > 0;
        spacesEmpty.textContent = term ? 'No spaces match your search and filter.' : spaceType === 'all' ? 'No spaces yet.' : 'No spaces in this category yet.';
      }
      updateCardGroups[section.id]?.();
      if (!section.hidden) matches += visible;
    }
    document.getElementById('search-status').textContent = term ? `${matches} results for “${query.value.trim()}”` : '';
  }
  window.addEventListener('hashchange', () => {
    render();
    if (location.hash === '#people') peoplePage.focus();
    if (location.hash === '#profile') profilePage.scrollIntoView({ behavior: 'instant' });
  });
  query.addEventListener('input', render);
  const searchToggle = document.querySelector('.profile-search-toggle');
  [searchToggle, query].forEach(control => {
    control.addEventListener('pointerdown', () => control.setAttribute('data-pointer-focus', ''));
    control.addEventListener('keydown', () => control.removeAttribute('data-pointer-focus'));
    control.addEventListener('blur', () => control.removeAttribute('data-pointer-focus'));
  });
  const searchPanel = document.getElementById('profile-search');
  const tabNav = document.querySelector('.profile-tabs');
  function setSearchOpen(open, pointer = false) {
    tabNav.classList.toggle('search-open', open);
    searchPanel.inert = !open;
    searchPanel.setAttribute('aria-hidden', String(!open));
    searchToggle.setAttribute('aria-expanded', String(open));
    searchToggle.setAttribute('aria-label', open ? 'Close profile search' : 'Search profile');
    if (open) {
      query.toggleAttribute('data-pointer-focus', pointer);
      query.focus({ preventScroll: true });
    } else {
      query.value = '';
      render();
      searchToggle.focus({ preventScroll: true });
    }
  }
  searchToggle.addEventListener('click', event => {
    setSearchOpen(searchToggle.getAttribute('aria-expanded') !== 'true', event.detail > 0);
  });
  tabNav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && searchToggle.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      setSearchOpen(false);
    }
  });
  render();
  document.querySelectorAll('.post').forEach(post => {
    const status = post.querySelector('.post-status');
    let shareStatusTimer;
    let shareClearTimer;
    const shareButton = post.querySelector('.post-actions [data-post-share]');
    const shareFeedback = document.createElement('span');
    shareFeedback.className = 'post-share-feedback';
    shareFeedback.setAttribute('role', 'status');
    const shareControl = document.createElement('span');
    shareControl.className = 'post-share-control';
    shareButton.before(shareControl);
    shareControl.append(shareButton, shareFeedback);
    for (const action of ['like', 'save']) {
      const button = post.querySelector(`[data-${action}]`);
      const key = `otherside-${action}-${post.dataset.post}`;
      let active = false;
      try { active = localStorage.getItem(key) === 'true'; } catch {}
      button.setAttribute('aria-pressed', String(active));
      button.addEventListener('click', () => {
        active = !active;
        button.setAttribute('aria-pressed', String(active));
        try { localStorage.setItem(key, String(active)); } catch {}
        status.textContent = action === 'like' ? '' : `${active ? 'Saved' : 'Save removed'} in this browser.`;
      });
    }
    post.querySelectorAll('[data-post-share]').forEach(button => button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(new URL(post.querySelector('.post-card')?.getAttribute('href') || `${location.pathname}#${post.id}`, location.origin).href);
        clearTimeout(shareStatusTimer);
        clearTimeout(shareClearTimer);
        shareFeedback.textContent = 'Post link copied';
        shareFeedback.classList.add('is-visible');
        shareStatusTimer = setTimeout(() => {
          shareFeedback.classList.remove('is-visible');
          shareClearTimer = setTimeout(() => { shareFeedback.textContent = ''; }, 200);
        }, 3000);
      } catch { status.textContent = 'Copy the address from your browser to share this post.'; }
      const menu = post.querySelector('.post-menu');
      if (menu) menu.open = false;
    }));
    const comments = post.querySelector('.post-comments');
    const commentField = comments.querySelector('textarea');
    const commentSend = comments.querySelector('.comment-send');
    function updateCommentSend() {
      commentSend.disabled = !commentField.value.trim();
    }
    commentField.addEventListener('input', updateCommentSend);
    commentField.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        updateCommentSend();
        if (!commentSend.disabled) comments.querySelector('form').requestSubmit(commentSend);
      }
    });
    updateCommentSend();
    const commentToggle = post.querySelector('[data-comment]');
    commentToggle.addEventListener('click', () => {
      comments.hidden = !comments.hidden;
      commentToggle.setAttribute('aria-expanded', String(!comments.hidden));
      if (!comments.hidden) { updateCommentSend(); commentField.focus(); }
    });
    const commentKey = `otherside-comments-${post.dataset.post}`;
    let entries = [];
    try {
      const saved = JSON.parse(localStorage.getItem(commentKey) || '[]');
      if (Array.isArray(saved)) entries = saved.flatMap(item => {
        if (typeof item === 'string') return [{ text: item, createdAt: Date.now(), liked: false }];
        if (item && typeof item.text === 'string') return [{ text: item.text, createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now(), liked: item.liked === true }];
        return [];
      });
    } catch {}
    function saveComments() {
      try { localStorage.setItem(commentKey, JSON.stringify(entries)); } catch {}
    }
    saveComments();
    function showComments() {
      const list = comments.querySelector('ul');
      list.replaceChildren();
      entries.forEach(entry => {
        const item = document.createElement('li');
        item.className = 'comment-item';
        const avatar = document.createElement('img');
        avatar.className = 'comment-avatar';
        avatar.src = '/images/otherside-avatar-retro.png';
        avatar.alt = '';
        avatar.width = 32; avatar.height = 32;
        const body = document.createElement('div');
        body.className = 'comment-body';
        const author = document.createElement('span');
        author.className = 'comment-author';
        author.textContent = 'theotherside';
        const text = document.createElement('p');
        text.className = 'comment-text';
        text.textContent = entry.text;
        const meta = document.createElement('div');
        meta.className = 'comment-meta';
        if (entry.createdAt) {
          const time = document.createElement('time');
          time.dateTime = new Date(entry.createdAt).toISOString();
          time.title = new Date(entry.createdAt).toLocaleString();
          const minutes = Math.max(0, Math.floor((Date.now() - entry.createdAt) / 60000));
          time.textContent = minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago`;
          meta.append(time);
        } else {
          const time = document.createElement('span');
          time.className = 'comment-time';
          time.textContent = 'Earlier';
          meta.append(time);
        }
        const reply = document.createElement('button');
        reply.type = 'button'; reply.textContent = 'Reply';
        reply.addEventListener('click', () => {
          commentField.value = '@theotherside ';
          updateCommentSend();
          commentField.focus();
        });
        const like = document.createElement('button');
        like.type = 'button'; like.className = 'comment-like';
        like.setAttribute('aria-label', 'Like comment');
        like.setAttribute('aria-pressed', String(entry.liked));
        const heart = post.querySelector('[data-like] svg').cloneNode(true);
        const count = document.createElement('span');
        count.textContent = entry.liked ? '1' : '0';
        like.append(heart, count);
        like.addEventListener('click', () => {
          entry.liked = !entry.liked;
          like.setAttribute('aria-pressed', String(entry.liked));
          count.textContent = entry.liked ? '1' : '0';
          saveComments();
        });
        meta.append(reply, like);
        body.append(author, text, meta);
        item.append(avatar, body);
        list.append(item);
      });
    }
    showComments();
    comments.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const field = comments.querySelector('textarea');
      const text = field.value.trim();
      if (!text) return;
      entries.push({ text, createdAt: Date.now(), liked: false });
      saveComments();
      showComments();
      field.value = '';
      updateCommentSend();
      status.textContent = '';
    });
  });
  document.querySelectorAll('.sample-video').forEach(video => {
    async function togglePlayback() {
      if (video.paused) {
        try { await video.play(); } catch { video.controls = true; }
      } else video.pause();
    }
    video.addEventListener('click', () => {
      if (!video.controls) togglePlayback();
    });
    video.addEventListener('keydown', event => {
      if (!video.controls && (event.key === ' ' || event.key === 'Enter')) {
        event.preventDefault();
        togglePlayback();
      }
    });
    function updateVideoLabel() {
      video.setAttribute('aria-label', `${video.paused ? 'Play' : 'Pause'} Lovesac design video`);
    }
    video.addEventListener('play', updateVideoLabel);
    video.addEventListener('pause', updateVideoLabel);
    updateVideoLabel();
  });
  const status = document.getElementById('share-status');
  const more = document.querySelector('.profile-more');
  const moreButton = more.querySelector('.more-button');
  const moreMenu = document.getElementById('profile-more-menu');
  function closeMore() { moreMenu.hidden = true; moreButton.setAttribute('aria-expanded', 'false'); }
  moreButton.addEventListener('click', () => {
    moreMenu.hidden = !moreMenu.hidden;
    moreButton.setAttribute('aria-expanded', String(!moreMenu.hidden));
    status.textContent = '';
  });
  document.addEventListener('click', event => { if (!more.contains(event.target)) closeMore(); });
  more.addEventListener('keydown', event => {
    if (event.key === 'Escape') { closeMore(); moreButton.focus(); }
  });
  async function copyProfile() {
    const label = more.querySelector('[data-profile-copy] span');
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      label.textContent = 'Link copied';
      setTimeout(() => { label.textContent = 'Copy profile link'; }, 3000);
    } catch { label.textContent = 'Copy link from address bar'; }
  }
  more.querySelector('[data-profile-copy]').addEventListener('click', copyProfile);
  more.querySelector('[data-profile-share]').addEventListener('click', async () => {
    if (!navigator.share) { await copyProfile(); return; }
    try { await navigator.share({ title: 'Claudia Ochoa — The Otherside', url: location.origin + location.pathname }); closeMore(); }
    catch (error) { if (error.name !== 'AbortError') await copyProfile(); }
  });
  async function sendThroughContactForm(payload) {
    const page = await fetch('/contact.html');
    if (!page.ok) throw new Error('Contact page unavailable');
    const contactPage = new DOMParser().parseFromString(await page.text(), 'text/html');
    const existingForm = contactPage.querySelector('form.contact-form');
    const accessKey = existingForm?.querySelector('input[name="access_key"]')?.value;
    if (!accessKey) throw new Error('Contact form unavailable');
    payload.set('access_key', accessKey);
    const response = await fetch(existingForm.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: payload
    });
    const result = await response.json();
    if (!response.ok || result.success !== true) throw new Error('Delivery rejected');
  }
  const reportDialog = document.getElementById('report-profile-dialog');
  const reportIntro = document.getElementById('report-profile-intro');
  const reportInstructions = reportIntro.textContent;
  const reportForm = document.getElementById('profile-report-reason');
  const reportContinue = reportForm.querySelector('button[type="submit"]');
  const reportReason = reportForm.elements.namedItem('profile-report');
  const reportReasons = reportForm.querySelector('fieldset');
  const reportDetails = document.getElementById('profile-report-details');
  const reportSelectedReason = reportDetails.querySelector('.report-selected-reason');
  const reportText = reportDetails.elements.namedItem('details');
  const reportSendStatus = reportDialog.querySelector('.report-send-status');
  const reportSubmit = reportDetails.querySelector('button[type="submit"]');
  const reportClose = reportDialog.querySelector('.report-profile-close');
  const reportBack = reportDetails.querySelector('[data-report-back]');
  const reportButton = profilePage.querySelector('.profile-report-button');
  const reportedLabel = document.getElementById('profile-reported-label');
  const reportReview = document.getElementById('profile-report-review');
  let profileReported = false;
  try { profileReported = localStorage.getItem('otherside-reported-claudia') === 'true'; } catch {}
  let sendingReport = false;
  let reportReturnFocus;
  document.querySelectorAll('[data-profile-report]').forEach(link => {
    link.addEventListener('click', event => {
      if (typeof reportDialog.showModal !== 'function') return;
      event.preventDefault();
      reportReturnFocus = more.contains(link) ? moreButton : link;
      closeMore();
      reportForm.reset();
      reportDetails.reset();
      reportIntro.textContent = reportInstructions;
      reportForm.hidden = false;
      reportDetails.hidden = true;
      reportSendStatus.textContent = '';
      reportContinue.disabled = true;
      reportContinue.textContent = 'Continue';
      reportDialog.showModal();
    });
  });
  reportForm.addEventListener('change', () => {
    reportContinue.disabled = !reportReason.value;
    reportContinue.textContent = reportReason.value === 'Something else' ? 'Continue' : reportSubmitLabel();
    reportSendStatus.textContent = '';
  });
  function reportSubmitLabel() {
    return blocked ? 'Submit report' : 'Submit report and block';
  }
  function handleReportSubmit(event) {
    event.preventDefault();
    if (sendingReport || !reportReason.value) return;
    const form = event.currentTarget;
    if (form === reportForm && reportReason.value === 'Something else') {
      reportIntro.textContent = 'If you’d like, tell us more about what happened.';
      reportSubmit.textContent = reportSubmitLabel();
      reportSelectedReason.textContent = reportReason.value;
      reportForm.hidden = true;
      reportDetails.hidden = false;
      reportSendStatus.textContent = '';
      reportSelectedReason.focus();
      return;
    }
    if (form === reportForm || reportReason.value === 'Something else') submitProfileReport(form);
  }
  reportForm.addEventListener('submit', handleReportSubmit);
  reportDetails.addEventListener('submit', handleReportSubmit);
  reportBack.addEventListener('click', () => {
    reportDetails.hidden = true;
    reportForm.hidden = false;
    reportIntro.textContent = reportInstructions;
    reportSendStatus.textContent = '';
    reportContinue.focus();
  });
  async function submitProfileReport(form) {
    const payload = new FormData(form);
    const details = form === reportDetails ? reportText.value.trim() : '';
    payload.delete('details');
    payload.delete('profile-report');
    payload.set('message', ['Report for @claudiaochoa', `Reason: ${reportReason.value}`, details].filter(Boolean).join('\n\n'));
    payload.set('subject', 'Profile report for @claudiaochoa');
    sendingReport = true;
    reportClose.disabled = reportBack.disabled = reportSubmit.disabled = reportContinue.disabled = true;
    reportReasons.disabled = reportText.disabled = true;
    reportSendStatus.textContent = 'Sending…';
    try {
      await sendThroughContactForm(payload);
      profileReported = true;
      try { localStorage.setItem('otherside-reported-claudia', 'true'); } catch {}
      setProfileBlocked(true);
      reportDetails.reset();
      reportReturnFocus = unblockButton;
      reportDialog.close();
      if (!profilePage.hidden && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
        reportedLabel.classList.add('is-animating');
      }
    } catch {
      reportSendStatus.textContent = 'Your report could not be sent. Please try again.';
    } finally {
      sendingReport = false;
      reportClose.disabled = reportBack.disabled = reportSubmit.disabled = reportContinue.disabled = false;
      reportReasons.disabled = reportText.disabled = false;
      if (reportDialog.open && document.activeElement === document.body) {
        (form === reportForm ? reportContinue : reportSubmit).focus();
      }
    }
  }
  reportClose.addEventListener('click', () => reportDialog.close());
  reportDialog.addEventListener('cancel', event => {
    if (sendingReport) event.preventDefault();
  });
  reportDialog.addEventListener('close', () => reportReturnFocus?.focus({ preventScroll: true }));
  function clearReportedAnimation() {
    reportedLabel.classList.remove('is-animating');
  }
  reportedLabel.addEventListener('animationend', event => {
    if (event.animationName === 'reported-spark-fade') clearReportedAnimation();
  });
  window.addEventListener('hashchange', clearReportedAnimation);
  const blockButton = more.querySelector('[data-profile-block]');
  const unblockButton = document.getElementById('unblock-profile');
  const blockedState = document.getElementById('profile-blocked');
  let blocked = false;
  try { blocked = localStorage.getItem('otherside-block-claudia') === 'true'; } catch {}
  function updateBlock() {
    profilePage.classList.toggle('is-blocked', blocked);
    document.querySelector('.profile-content').hidden = blocked;
    blockedState.hidden = !blocked;
    unblockButton.hidden = !blocked;
    reportButton.hidden = profileReported;
    reportedLabel.hidden = !blocked || !profileReported;
    reportReview.hidden = !blocked || !profileReported;
    blockButton.setAttribute('aria-pressed', String(blocked));
    blockButton.querySelector('span').textContent = blocked ? 'Unblock' : 'Block';
    status.textContent = '';
  }
  function setProfileBlocked(value) {
    blocked = value;
    try { localStorage.setItem('otherside-block-claudia', String(blocked)); } catch {}
    updateBlock();
  }
  function toggleProfileBlock() {
    setProfileBlocked(!blocked);
    closeMore();
    (blocked ? unblockButton : moreButton).focus({ preventScroll: true });
  }
  blockButton.addEventListener('click', toggleProfileBlock);
  unblockButton.addEventListener('click', toggleProfileBlock);
  const members = [
    { id: 'claudia', name: 'Claudia Ochoa', handle: 'claudiaochoa', image: '/images/claudia-ochoa-headshot.webp' }
  ];
  const workspace = document.getElementById('messages');
  const conversationList = document.getElementById('conversation-list');
  const rowOptionsTemplate = document.getElementById('conversation-row-options');
  let openRowOptions;
  const messageSearch = document.getElementById('message-search');
  const messageDraft = document.getElementById('message-draft');
  const messageForm = document.getElementById('message-form');
  const messageSubmit = messageForm.querySelector('button');
  const thread = workspace.querySelector('.message-thread');
  const log = workspace.querySelector('.message-conversation');
  const contactMessage = document.getElementById('message-contact-template').content.firstElementChild.cloneNode(true);
  const contactAvatar = contactMessage.querySelector('img');
  const contactForm = contactMessage.querySelector('form');
  const contactFields = [...contactForm.querySelectorAll('input:not([hidden]), button')];
  const contactStatus = contactForm.querySelector('.message-contact-status');
  const deliveredTemplate = document.getElementById('message-delivered-template');
  let sendingContact = false;
  let activeMember = null;
  let conversationFilter = 'all';
  let messageHistory = {};
  try { messageHistory = JSON.parse(localStorage.getItem('otherside-message-preview') || '{}') || {}; } catch {}
  let chatSettings = {};
  try { chatSettings = JSON.parse(localStorage.getItem('otherside-chat-settings') || '{}') || {}; } catch {}
  if (chatSettings.claudia?.blocked) {
    setProfileBlocked(true);
    delete chatSettings.claudia.blocked;
    saveChatSettings();
  } else {
    updateBlock();
  }
  const chatMore = workspace.querySelector('.conversation-more');
  const chatToggle = chatMore.querySelector('.conversation-more-toggle');
  const chatMenu = document.getElementById('conversation-menu');
  const chatSearch = workspace.querySelector('.chat-search');
  const chatQuery = chatSearch.querySelector('input');
  function settings() { return chatSettings[activeMember.id] ||= {}; }
  function pendingMessage() {
    return messageHistory[activeMember?.id]?.at(-1)?.delivery === 'pending'
      ? messageHistory[activeMember.id].at(-1)
      : null;
  }
  function saveMessageHistory() {
    try { localStorage.setItem('otherside-message-preview', JSON.stringify(messageHistory)); } catch {}
  }
  function saveChatSettings() {
    try { localStorage.setItem('otherside-chat-settings', JSON.stringify(chatSettings)); } catch {}
  }
  function toggleArchive(member) {
    const state = chatSettings[member.id] ||= {};
    state.archived = !state.archived;
    saveChatSettings();
    if (activeMember?.id === member.id) {
      location.hash = 'messages';
      syncMessages();
    } else {
      drawConversations();
    }
    workspace.querySelector('[data-conversation-filter][aria-pressed="true"]').focus();
  }
  function closeChatMenu() { chatMenu.hidden = true; chatToggle.setAttribute('aria-expanded', 'false'); }
  function updateChatOptions() {
    if (!activeMember) return;
    const state = settings();
    for (const [action, label] of [['mute', state.muted ? 'Unmute notifications' : 'Mute notifications'], ['archive', state.archived ? 'Unarchive conversation' : 'Archive conversation'], ['block', blocked ? 'Unblock' : 'Block']]) {
      chatMenu.querySelector(`[data-chat-action="${action}"] span`).textContent = label;
    }
    const view = chatMenu.querySelector('[data-chat-action="view"]');
    view.disabled = activeMember.id !== 'claudia';
    view.title = view.disabled ? 'This sample member has no profile yet' : '';
    messageDraft.disabled = blocked;
    messageSubmit.disabled = blocked || !messageDraft.value.trim();
    messageForm.hidden = blocked || Boolean(pendingMessage());
    for (const field of contactFields) field.disabled = sendingContact || blocked;
    for (const action of ['block', 'delete']) {
      chatMenu.querySelector(`[data-chat-action="${action}"]`).disabled = sendingContact;
    }
  }
  chatToggle.addEventListener('click', () => {
    chatMenu.hidden = !chatMenu.hidden;
    chatToggle.setAttribute('aria-expanded', String(!chatMenu.hidden));
  });
  document.addEventListener('click', event => {
    if (!chatMore.contains(event.target)) closeChatMenu();
    if (openRowOptions && !openRowOptions.group.contains(event.target)) openRowOptions.close();
  });
  chatMore.addEventListener('keydown', event => { if (event.key === 'Escape') { closeChatMenu(); chatToggle.focus(); } });
  chatQuery.addEventListener('input', drawMessageHistory);
  chatSearch.querySelector('button').addEventListener('click', () => { chatSearch.hidden = true; chatQuery.value = ''; drawMessageHistory(); chatToggle.focus(); });
  chatMenu.querySelectorAll('[data-chat-action]').forEach(button => button.addEventListener('click', () => {
    if (!activeMember) return;
    const action = button.dataset.chatAction;
    const state = settings();
    if (action === 'view') location.hash = 'posts';
    if (action === 'search') { chatSearch.hidden = false; chatQuery.focus(); }
    if (action === 'mute') { state.muted = !state.muted; saveChatSettings(); }
    if (action === 'archive') {
      toggleArchive(activeMember);
      return;
    }
    if (action === 'block') {
      setProfileBlocked(!blocked);
      drawMessageHistory();
      drawConversations();
      chatToggle.focus({ preventScroll: true });
    }
    if (action === 'report') location.href = '/contact.html?subject=' + encodeURIComponent('Report conversation with @' + activeMember.handle);
    if (action === 'delete' && window.confirm('Delete this conversation and its saved draft from this browser?')) {
      delete messageHistory[activeMember.id];
      contactForm.reset();
      contactStatus.textContent = '';
      try { localStorage.setItem('otherside-message-preview', JSON.stringify(messageHistory)); localStorage.removeItem('otherside-message-draft-' + activeMember.id); } catch {}
      messageDraft.value = ''; drawMessageHistory(); drawConversations();
    }
    updateChatOptions(); closeChatMenu();
  }));
  function drawConversations() {
    openRowOptions?.close();
    conversationList.replaceChildren();
    const term = messageSearch.value.trim().toLowerCase();
    members.filter(member => (conversationFilter === 'all' ? !chatSettings[member.id]?.archived : conversationFilter === 'archived' && chatSettings[member.id]?.archived) && (member.name + member.handle).toLowerCase().includes(term)).forEach(member => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'conversation-row';
      button.setAttribute('aria-current', String(activeMember?.id === member.id));
      const avatar = document.createElement('span');
      avatar.className = 'conversation-avatar';
      if (member.image) {
        const image = document.createElement('img'); image.src = member.image; image.alt = ''; avatar.append(image);
      } else avatar.textContent = member.name.split(' ').map(word => word[0]).join('');
      const copy = document.createElement('span');
      const name = document.createElement('strong'); name.textContent = member.name;
      const subtitle = document.createElement('small');
      const history = messageHistory[member.id];
      subtitle.textContent = blocked ? 'Blocked profile' : Array.isArray(history) && history.length ? history.at(-1).text : 'New conversation';
      copy.append(name, subtitle); button.append(avatar, copy);
      button.addEventListener('click', () => { location.hash = `messages/${member.id}`; });
      const item = document.createElement('div');
      item.className = 'conversation-list-item';
      const options = rowOptionsTemplate.content.firstElementChild.cloneNode(true);
      const toggle = options.querySelector('.conversation-more-toggle');
      const menu = options.querySelector('.profile-more-menu');
      const archive = menu.querySelector('button');
      menu.id = `conversation-row-menu-${member.id}`;
      toggle.setAttribute('aria-label', `Options for ${member.name}`);
      toggle.setAttribute('aria-controls', menu.id);
      archive.querySelector('span').textContent = chatSettings[member.id]?.archived ? 'Unarchive conversation' : 'Archive conversation';
      const close = () => {
        menu.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        openRowOptions = undefined;
      };
      toggle.addEventListener('click', () => {
        if (!menu.hidden) {
          close();
          return;
        }
        openRowOptions?.close();
        menu.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        openRowOptions = { group: options, close };
      });
      options.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || menu.hidden) return;
        close();
        toggle.focus();
      });
      archive.addEventListener('click', () => toggleArchive(member));
      item.append(button, options);
      conversationList.append(item);
    });
    const empty = document.getElementById('conversation-empty');
    empty.hidden = conversationList.childElementCount > 0;
    const onlyArchived = conversationFilter === 'all' && members.every(member => chatSettings[member.id]?.archived);
    const state = term ? 'search' : onlyArchived ? 'all-archived' : conversationFilter;
    const artwork = {
      all: `
        <mask id="inbox-eye-cutout" maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="128">
          <rect width="140" height="128" fill="#fff" stroke="none"/>
          <path d="M41 74Q70 49 99 74Q70 99 41 74Z" fill="#000" stroke="none"/>
        </mask>
        <circle cx="70" cy="74" r="40" fill="#171717" stroke="none" mask="url(#inbox-eye-cutout)"/>
        <circle cx="70" cy="74" r="8.4" fill="#171717" stroke="none"/>
        <path d="M19 45q-16 29 0 58m102-58q16 29 0 58" stroke="#171717" stroke-width="2.2"/>
        <path d="M70 14v13m-6.5-6.5h13" stroke="#171717" stroke-width="2" stroke-linecap="butt"/>
      `,
      requests: `
        <mask id="requests-eye-cutouts" maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="128">
          <rect width="140" height="128" fill="#fff" stroke="none"/>
          <path fill="#000" stroke="none" d="M34 65q16-15 32 0-16 15-32 0Z"/>
          <circle cx="92" cy="80" r="5" fill="#000" stroke="none"/>
        </mask>
        <g fill="#171717" stroke="none" mask="url(#requests-eye-cutouts)">
          <path d="M70 37.4a40 40 0 1 0 0 69.2 40 40 0 0 1 0-69.2Z"/>
          <path d="M70 37.4a40 40 0 0 1 20 34.6c-1.2-14.2-8.7-26.5-20-34.6ZM70 106.6c10.6-8.2 17.1-17.4 19.3-29.4A40 40 0 0 1 70 106.6Z"/>
          <path d="M76 80q16-15 32 0-16 15-32 0Z"/>
        </g>
        <circle cx="50" cy="65" r="5" fill="#171717" stroke="none"/>
        <path d="M70 37.4a40 40 0 1 1 0 69.2" stroke="#171717" stroke-width="3" stroke-linecap="butt"/>
        <path d="M70 9v14m-7-7h14" stroke="#171717" stroke-width="2" stroke-linecap="butt"/>
      `,
      archived: `
        <g transform="translate(16 14) scale(.36) translate(-219 -91)" fill="#171717" stroke="none">
          <mask id="archived-eye-cutout" maskUnits="userSpaceOnUse" x="219" y="91" width="300" height="279">
            <rect x="219" y="91" width="300" height="279" fill="#fff"/>
            <path d="M244 270Q303 212 361 270Q302 328 244 270Z" fill="#000"/>
          </mask>
          <path d="M322 91C262 107 219 163 219 227A142 142 0 0 0 497 267A126 126 0 0 1 322 91Z" mask="url(#archived-eye-cutout)"/>
          <circle cx="302" cy="270" r="18.5"/>
          <path d="m436 125 13 35 35 14-35 13-13 35-13-35-35-13 35-14Z"/>
          <circle cx="510" cy="272" r="8"/>
        </g>
      `,
      search: '<circle cx="70" cy="64" r="48" fill="#eee" stroke="none"/><circle cx="62" cy="57" r="23" fill="#fafafa"/><path d="m80 76 22 22M52 57h20"/>'
    };
    const copy = {
      requests: ['Hello, stranger.', 'You never know who might cross\nyour path. Messages from someone\nnew will appear here.', 'Back to conversations'],
      archived: ['Until next time.', 'Some conversations can wait.\nThe ones you tuck away will be here whenever you need them.', 'Back to conversations'],
      search: ['No echoes here.', 'Try another name or clear your search to find your conversations.', 'Clear search'],
      all: ['Anybody out there?', "It's a little quiet around here.\nYou can always pick up where\nyou left\u00a0off.", onlyArchived ? 'View archived conversations' : 'Start a conversation']
    };
    const [title, description, action] = copy[state] || copy.all;
    empty.dataset.state = state;
    empty.querySelector('.conversation-zero-art').innerHTML = '<svg viewBox="0 0 140 128" fill="none" stroke="#777" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (artwork[state] || artwork.all) + '</svg>';
    empty.querySelector('h2').textContent = title;
    empty.querySelector('p').textContent = description;
    empty.querySelector('button').textContent = action;
  }
  function drawMessageHistory() {
    log.replaceChildren();
    if (blocked) {
      const notice = document.createElement('p');
      notice.className = 'message-start';
      notice.textContent = 'Unblock this profile to see the conversation.';
      log.append(notice);
      return;
    }
    const history = messageHistory[activeMember.id];
    if (!Array.isArray(history) || !history.length) {
      const empty = document.createElement('p'); empty.className = 'message-start'; empty.textContent = 'Start a conversation.'; log.append(empty);
    } else history.forEach(entry => {
      if (!entry || typeof entry.text !== 'string') return;
      if (chatQuery.value.trim() && !entry.text.toLowerCase().includes(chatQuery.value.trim().toLowerCase())) return;
      const bubble = document.createElement('p'); bubble.className = 'message-bubble'; bubble.textContent = entry.text; log.append(bubble);
      if (entry.delivery === 'delivered') log.append(deliveredTemplate.content.cloneNode(true));
    });
    if (pendingMessage()) {
      contactAvatar.src = activeMember.image;
      contactAvatar.alt = activeMember.name;
      log.append(contactMessage);
    }
    if (!log.childElementCount) { const empty = document.createElement('p'); empty.className = 'message-start'; empty.textContent = 'No matching messages.'; log.append(empty); }
    log.scrollTop = log.scrollHeight;
  }
  function syncMessages() {
    closeChatMenu(); chatSearch.hidden = true; chatQuery.value = '';
    activeMember = members.find(member => location.hash === `#messages/${member.id}`) || null;
    workspace.classList.toggle('has-conversation', Boolean(activeMember));
    thread.hidden = !activeMember;
    workspace.querySelector('.message-inbox-empty').hidden = Boolean(activeMember);
    if (activeMember) {
      const recipient = workspace.querySelector('.message-recipient');
      recipient.querySelector('h3').textContent = activeMember.name;
      recipient.querySelector('span').textContent = '@' + activeMember.handle;
      const image = recipient.querySelector('img'); image.hidden = !activeMember.image;
      if (activeMember.image) image.src = activeMember.image; else image.removeAttribute('src');
      messageDraft.setAttribute('aria-label', 'Message ' + activeMember.name);
      try { messageDraft.value = localStorage.getItem('otherside-message-draft-' + activeMember.id) || ''; } catch { messageDraft.value = ''; }
      messageSubmit.disabled = !messageDraft.value.trim();
      updateChatOptions();
      drawMessageHistory();
    }
    drawConversations();
  }
  window.addEventListener('hashchange', syncMessages);
  document.querySelector('.profile-actions a[href="#messages/claudia"]').addEventListener('click', event => {
    event.preventDefault();
    history.pushState(null, '', '#messages/claudia');
    render();
    syncMessages();
    const field = pendingMessage() ? contactForm.elements.namedItem('name') : messageDraft;
    field.focus({ preventScroll: true });
  });
  messageSearch.addEventListener('input', drawConversations);
  const conversationFilters = workspace.querySelectorAll('[data-conversation-filter]');
  function selectConversationFilter(filter) {
    conversationFilter = filter;
    conversationFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.conversationFilter === filter)));
    drawConversations();
  }
  document.querySelector('.conversation-zero-action').addEventListener('click', () => {
    const state = document.getElementById('conversation-empty').dataset.state;
    if (state === 'search') {
      messageSearch.value = '';
      drawConversations();
      messageSearch.focus();
      return;
    }
    const filter = state === 'all-archived' ? 'archived' : 'all';
    selectConversationFilter(filter);
    workspace.querySelector('[data-conversation-filter][aria-pressed="true"]').focus();
    if (state === 'all') location.hash = 'messages/claudia';
  });
  conversationFilters.forEach(button => button.addEventListener('click', () => selectConversationFilter(button.dataset.conversationFilter)));
  document.getElementById('new-message').addEventListener('click', () => {
    location.hash = 'messages';
    messageSearch.value = '';
    selectConversationFilter('all');
    messageSearch.focus();
  });
  messageDraft.addEventListener('input', () => {
    messageSubmit.disabled = !messageDraft.value.trim();
    if (activeMember) try { localStorage.setItem('otherside-message-draft-' + activeMember.id, messageDraft.value); } catch {}
  });
  messageDraft.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault(); if (!messageSubmit.disabled) messageForm.requestSubmit();
    }
  });
  messageForm.addEventListener('submit', event => {
    event.preventDefault();
    const text = messageDraft.value.trim();
    if (!activeMember || !text || blocked || pendingMessage()) return;
    if (!Array.isArray(messageHistory[activeMember.id])) messageHistory[activeMember.id] = [];
    messageHistory[activeMember.id].push({ text, createdAt: Date.now(), delivery: 'pending' });
    saveMessageHistory();
    try {
      localStorage.removeItem('otherside-message-draft-' + activeMember.id);
    } catch {}
    messageDraft.value = '';
    chatQuery.value = '';
    chatSearch.hidden = true;
    updateChatOptions();
    drawMessageHistory(); drawConversations();
    contactForm.elements.namedItem('name').focus();
  });
  contactForm.querySelector('.message-contact-edit').addEventListener('click', () => {
    const entry = pendingMessage();
    if (!entry || sendingContact || blocked) return;
    messageDraft.value = entry.text;
    messageDraft.dispatchEvent(new Event('input'));
    messageHistory[activeMember.id].pop();
    saveMessageHistory();
    contactStatus.textContent = '';
    updateChatOptions();
    drawMessageHistory();
    drawConversations();
    messageDraft.focus();
  });
  contactForm.addEventListener('submit', async event => {
    event.preventDefault();
    const entry = pendingMessage();
    if (!entry || sendingContact || blocked) return;
    const payload = new FormData(contactForm);
    const name = payload.get('name').trim();
    if (!name) {
      contactStatus.textContent = 'Enter your name to continue.';
      contactForm.elements.namedItem('name').focus();
      return;
    }
    const recipientId = activeMember.id;
    sendingContact = true;
    contactStatus.textContent = 'Sending…';
    updateChatOptions();
    try {
      payload.set('name', name);
      payload.set('message', entry.text);
      payload.set('subject', 'New message from The Otherside');
      await sendThroughContactForm(payload);
      entry.delivery = 'delivered';
      saveMessageHistory();
      contactForm.reset();
      contactStatus.textContent = '';
    } catch {
      contactStatus.textContent = 'Your message could not be sent. Please try again.';
    } finally {
      sendingContact = false;
      if (activeMember?.id === recipientId) {
        updateChatOptions();
        if (entry.delivery === 'delivered') {
          drawMessageHistory();
          messageDraft.focus({ preventScroll: true });
        }
      }
      drawConversations();
    }
  });
  syncMessages();
  const follow = document.getElementById('follow-profile');
  let following = false;
  try { following = localStorage.getItem('otherside-follow-claudia') === 'true'; } catch {}
  function updateFollow() {
    follow.textContent = following ? 'Following' : 'Follow';
    follow.setAttribute('aria-pressed', String(following));
  }
  updateFollow();
  follow.addEventListener('click', () => {
    following = !following;
    updateFollow();
    try { localStorage.setItem('otherside-follow-claudia', String(following)); } catch {}
    status.textContent = '';
  });
})();
