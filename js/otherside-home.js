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
  const myProfile = document.getElementById('my-profile');
  const myBookmarks = document.getElementById('my-bookmarks');
  const createCollection = document.getElementById('create-bookmark-collection');
  const savedCardTemplate = document.getElementById('bookmark-card');
  const skipLink = document.querySelector('.skip-link');
  const railMoreToggle = document.querySelector('.rail-more-toggle');
  const railMorePanel = document.getElementById('rail-more-panel');
  const mobileRail = window.matchMedia('(max-width: 520px)');

  function closeRailMore() {
    railMoreToggle.setAttribute('aria-expanded', 'false');
  }

  railMoreToggle.addEventListener('click', () => {
    const expanded = railMoreToggle.getAttribute('aria-expanded') === 'true';
    railMoreToggle.setAttribute('aria-expanded', String(!expanded));
  });
  document.addEventListener('click', event => {
    if (!railMoreToggle.contains(event.target) && !railMorePanel.contains(event.target)) closeRailMore();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && railMoreToggle.getAttribute('aria-expanded') === 'true') {
      closeRailMore();
      railMoreToggle.focus();
    }
  });
  window.addEventListener('hashchange', closeRailMore);
  mobileRail.addEventListener('change', closeRailMore);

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
  const collectionTiles = new Map([...document.querySelectorAll('#collections .collection-item')].map(tile => [
    tile.querySelector('.collection-rollover strong').id, tile,
  ]));
  const feed = document.getElementById('posts');
  posts.forEach(post => feed.append(post));
  const { layout: layoutPosts, observe: observePosts } = setupMasonry(feed);
  observePosts(posts);
  const account = setupAccount();
  const bookmarks = setupBookmarks();
  const likes = setupLikes();
  function setupMasonry(grid) {
    let frame;
    let previousColumnCount;
    let items = [];
    const observer = new ResizeObserver(layout);
    window.addEventListener('resize', layout);

    function layout() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!grid.getClientRects().length) return;
        const visible = [...grid.children].filter(item => !item.hidden && item.matches('.post, .bookmark-card'));
        const styles = getComputedStyle(grid);
        const columnCount = Number(styles.getPropertyValue('--post-columns'));
        const gap = parseFloat(styles.columnGap);
        // Old column coordinates can create implicit tracks after crossing a breakpoint.
        if (columnCount !== previousColumnCount) {
          for (const item of items) {
            item.style.removeProperty('grid-column');
            item.style.removeProperty('grid-row');
          }
          previousColumnCount = columnCount;
        }
        grid.classList.toggle('masonry-ready', visible.length > 0);
        const heights = visible.map(item => Math.ceil(item.getBoundingClientRect().height));
        const columnEnds = Array(columnCount).fill(0);
        const placedColumns = new Map();
        visible.forEach((item, index) => {
          const anchorColumn = placedColumns.get(item.dataset.stackAfter);
          const column = anchorColumn ?? columnEnds.indexOf(Math.min(...columnEnds));
          item.style.gridColumn = String(column + 1);
          item.style.gridRow = `${columnEnds[column] + 1} / span ${heights[index]}`;
          columnEnds[column] += heights[index] + Math.round(gap);
          placedColumns.set(item.id, column);
        });
      });
    }

    function observe(cards) {
      observer.disconnect();
      items = cards;
      for (const card of items) observer.observe(card.querySelector('.post-inner') || card);
      layout();
    }

    return { layout, observe };
  }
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
    const requested = collectionTiles.has(hash) ? 'collections' : hash === 'media' ? 'spaces' : hash || 'posts';
    const showPeople = requested === 'people';
    const showMyPosts = requested === 'my-profile' || requested === 'my-profile/posts';
    const showMyBookmarks = requested === 'my-profile/bookmarks';
    const openingBookmarks = showMyBookmarks && (myProfile.hidden || myBookmarks.hidden);
    const showMyLikes = requested === 'my-profile/likes';
    const showMyProfile = showMyPosts || showMyBookmarks || showMyLikes;
    const selected = requested === 'messages' || requested.startsWith('messages/') ? 'messages' : tabs.some(tab => tab.dataset.filter === requested) ? requested : 'posts';
    profilePage.hidden = showPeople || showMyProfile || selected === 'messages';
    peoplePage.hidden = !showPeople;
    myProfile.hidden = !showMyProfile;
    skipLink.href = showMyProfile ? location.hash : '#profile-main';
    document.getElementById('messages').hidden = selected !== 'messages';
    const term = selected === 'messages' ? '' : query.value.trim().toLowerCase();
    for (const tab of tabs) {
      if (tab.dataset.filter === selected) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    postToolbar.hidden = selected !== 'posts';
    collectionsToolbar.hidden = selected !== 'collections';
    spacesToolbar.hidden = selected !== 'spaces';
    const activeRoute = showMyProfile ? '#my-profile' : selected === 'messages' ? '#messages' : '#profile';
    document.querySelectorAll('.rail nav a, .rail-avatar').forEach(link => {
      const active = link.hash === activeRoute;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (showMyProfile) {
      document.getElementById('my-posts').hidden = !showMyPosts;
      myBookmarks.hidden = !showMyBookmarks;
      document.getElementById('my-likes').hidden = !showMyLikes;
      createCollection.hidden = !showMyBookmarks;
      const activePanel = showMyPosts ? 'my-posts' : showMyBookmarks ? 'my-bookmarks' : 'my-likes';
      for (const link of myProfile.querySelectorAll('.profile-tabs a')) {
        if (link.getAttribute('aria-controls') === activePanel) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      if (openingBookmarks) bookmarks.open();
      else if (showMyBookmarks) bookmarks.render();
      if (showMyLikes) likes.render();
    }
    if (profilePage.hidden) return;
    layoutPosts();
    postFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.postFilter === postType)));
    collectionFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.collectionFilter === collectionType)));
    spaceFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.spaceFilter === spaceType)));
    let matches = 0;
    for (const section of sections) {
      const cards = [...section.querySelectorAll('.post, .collection-item, .space-item')];
      let visible = 0;
      for (const card of cards) {
        const title = card.querySelector('.collection-rollover')?.textContent ?? card.textContent;
        const text = [title, card.querySelector('img')?.alt, card.dataset.collectionCategory, card.dataset.spaceCategory].join(' ');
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
    bookmarks.clearToast();
    const post = posts.find(item => `#${item.id}` === location.hash);
    const tile = collectionTiles.get(location.hash.slice(1));
    if (post || tile) query.value = '';
    if (post) postType = 'all';
    if (tile) {
      collectionType = 'all';
      collectionsToolbar.querySelector('[data-card-view="grid"]').click();
    }
    render();
    if (post || tile) focusLinkedItem(post || tile);
    if (location.hash === '#people') peoplePage.focus();
    if (!myProfile.hidden) myProfile.focus();
    if (location.hash === '#profile') profilePage.scrollIntoView({ behavior: 'instant' });
  });
  skipLink.addEventListener('click', event => {
    if (myProfile.hidden) return;
    event.preventDefault();
    myProfile.focus();
  });
  function focusLinkedItem(item) {
    requestAnimationFrame(() => {
      if (!item.getClientRects().length) return;
      if (!item.hasAttribute('tabindex')) item.tabIndex = -1;
      item.focus({ preventScroll: true });
      item.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
  }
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
  const linkedItem = collectionTiles.get(location.hash.slice(1)) || posts.find(post => `#${post.id}` === location.hash);
  if (linkedItem) focusLinkedItem(linkedItem);

  function setupAccount() {
    const key = 'otherside-account-profile';
    const edit = document.getElementById('edit-account-profile');
    const settings = document.getElementById('account-settings');
    const fields = edit.querySelector('form').elements;
    const order = settings.querySelector('select');
    const error = edit.querySelector('.account-error');
    const status = document.getElementById('account-status');
    const shareButton = document.getElementById('share-account-profile');
    const shareFeedback = myProfile.querySelector('.account-share-feedback');
    const website = document.getElementById('my-profile-website');
    const bio = document.getElementById('my-profile-bio');
    const avatar = myProfile.querySelector('.avatar');
    const railAvatar = document.querySelector('.rail-avatar img');
    const defaultPhoto = avatar.getAttribute('src');
    const defaultBio = bio.textContent;
    let profile = { displayName: 'The Otherside', handle: 'theotherside', bio: defaultBio, website: '', photo: '', bookmarkOrder: 'newest' };
    let inMemoryOnly = false;
    let shareTimer;

    function readProfile() {
      try {
        profile = { ...profile, ...JSON.parse(localStorage.getItem(key)) };
        if (profile.displayName === 'Otherside Member') profile.displayName = 'The Otherside';
        if (profile.handle === 'member') profile.handle = 'theotherside';
        if (profile.bio === '') profile.bio = defaultBio;
      } catch {}
    }

    function saveProfile(changes) {
      if (!inMemoryOnly) readProfile();
      profile = { ...profile, ...changes };
      try {
        localStorage.setItem(key, JSON.stringify(profile));
        inMemoryOnly = false;
        return true;
      } catch {
        inMemoryOnly = true;
        return false;
      }
    }

    function websiteUrl(value) {
      try {
        const url = new URL(value);
        return ['https:', 'http:'].includes(url.protocol) ? url : null;
      } catch {
        return null;
      }
    }

    function drawProfile() {
      document.getElementById('my-profile-name').textContent = profile.displayName;
      document.getElementById('my-profile-handle').textContent = `@${profile.handle}`;
      bio.textContent = profile.bio;
      bio.hidden = !profile.bio;
      const url = websiteUrl(profile.website);
      website.hidden = !url;
      if (url) {
        website.href = url.href;
        website.querySelector('span').textContent = url.hostname;
      } else {
        website.removeAttribute('href');
      }
      avatar.src = railAvatar.src = profile.photo || defaultPhoto;
    }

    async function makeProfilePhoto(file) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
        throw new Error('Choose a JPEG, PNG, or WebP image under 12 MB.');
      }
      let image;
      try {
        image = await createImageBitmap(file);
        const size = Math.min(image.width, image.height);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = Math.min(size, 512);
        canvas.getContext('2d').drawImage(image, (image.width - size) / 2, (image.height - size) / 2,
          size, size, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/webp', 0.87);
      } catch {
        throw new Error('This photo could not be opened. Choose another image.');
      } finally {
        image?.close();
      }
    }

    readProfile();
    drawProfile();
    shareButton.addEventListener('click', async () => {
      const url = new URL('/#my-profile', location.origin).href;
      if (navigator.share) {
        try {
          await navigator.share({ title: 'The Otherside', url });
          return;
        } catch (failure) {
          if (failure.name === 'AbortError') return;
        }
      }
      clearTimeout(shareTimer);
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = shareFeedback.textContent = 'Profile link copied';
      } catch {
        status.textContent = shareFeedback.textContent = 'Copy the profile link from your address bar.';
      }
      shareTimer = setTimeout(() => { shareFeedback.textContent = ''; }, 4000);
    });
    for (const button of myProfile.querySelectorAll('[data-account-dialog]')) {
      const dialog = document.getElementById(button.dataset.accountDialog);
      button.addEventListener('click', () => {
        if (dialog === edit) {
          for (const key of ['displayName', 'handle', 'bio', 'website']) fields[key].value = profile[key];
          fields.photo.value = '';
          error.hidden = true;
        } else {
          order.value = profile.bookmarkOrder;
        }
        dialog.showModal();
      });
      dialog.querySelector('[data-account-cancel]').addEventListener('click', () => dialog.close());
    }

    edit.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      const displayName = fields.displayName.value.trim();
      const handle = fields.handle.value.trim().replace(/^@/, '').toLowerCase();
      const website = fields.website.value.trim();
      const changes = { displayName, handle, website, bio: fields.bio.value.trim() };
      error.hidden = false;
      if (!displayName || !/^[a-z0-9._]{1,24}$/.test(handle) || (website && !websiteUrl(website))) {
        error.textContent = 'Enter a display name, a valid handle, and an HTTP or HTTPS website address if you include one.';
        return;
      }
      error.hidden = true;
      const file = fields.photo.files[0];
      if (file) {
        const save = edit.querySelector('[type="submit"]');
        save.disabled = true;
        try {
          changes.photo = await makeProfilePhoto(file);
        } catch (failure) {
          error.textContent = failure.message;
          error.hidden = false;
          return;
        } finally {
          save.disabled = false;
        }
        if (!edit.open || fields.photo.files[0] !== file) return;
      }
      const saved = saveProfile(changes);
      drawProfile();
      edit.close();
      status.textContent = saved ? 'Profile updated' : 'Profile updated for this visit';
    });

    settings.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const saved = saveProfile({ bookmarkOrder: order.value });
      bookmarks.render();
      settings.close();
      status.textContent = saved ? 'Settings saved' : 'Settings saved for this visit';
    });

    return { get bookmarkOrder() { return profile.bookmarkOrder; } };
  }

  function bookmarkTitle(item) {
    const copy = item.querySelector('.collection-rollover strong, .post-copy :is(h2, p)');
    return copy ? [...copy.childNodes].map(node => node.textContent.trim()).filter(Boolean).join(' ') : 'Saved item';
  }

  function createSavedCard(item, id) {
    const card = savedCardTemplate.content.firstElementChild.cloneNode(true);
    card.dataset.bookmarkId = id;
    const link = card.querySelector('.bookmark-link');
    link.href = `#${item.id || id}`;
    const originalPreview = item.querySelector('.post-preview');
    if (originalPreview) {
      const preview = originalPreview.cloneNode(true);
      preview.querySelectorAll('button, .bookmark-toast').forEach(control => control.remove());
      preview.querySelectorAll('a').forEach(nested => nested.replaceWith(...nested.childNodes));
      preview.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      for (const video of preview.querySelectorAll('video')) {
        video.removeAttribute('controls');
        video.removeAttribute('autoplay');
        video.removeAttribute('tabindex');
        video.preload = 'none';
      }
      card.classList.add(...item.classList);
      card.dataset.post = item.dataset.post;
      card.dataset.postType = item.dataset.postType;
      link.replaceChildren(preview);
    } else {
      const art = item.querySelector('.collection-art').cloneNode(true);
      const originalCaption = item.querySelector('.collection-rollover');
      const caption = document.createElement('span');
      caption.className = originalCaption.className;
      caption.append(...[...originalCaption.childNodes].map(node => node.cloneNode(true)));
      caption.querySelector('strong').removeAttribute('id');
      card.classList.add('collection-item');
      link.append(art, caption);
    }
    return card;
  }

  function setupLikes() {
    const panel = document.getElementById('my-likes');
    const grid = panel.querySelector('.bookmarks-grid');
    const empty = panel.querySelector('.bookmarks-empty');
    const tab = myProfile.querySelector('[aria-controls="my-likes"]');
    const masonry = setupMasonry(grid);
    const buttons = new Map(posts.map(post => [post.dataset.post, post.querySelector('[data-like]')]));
    const keyPrefix = 'otherside-like-';

    function readLike(id, button) {
      try {
        button.setAttribute('aria-pressed', String(localStorage.getItem(keyPrefix + id) === 'true'));
      } catch {}
    }

    function drawLikes() {
      const cards = posts.filter(post => buttons.get(post.dataset.post).getAttribute('aria-pressed') === 'true').map(post => {
        const id = post.dataset.post;
        const card = createSavedCard(post, id);
        const unlike = buttons.get(id).cloneNode(true);
        unlike.classList.add('post-bookmark');
        unlike.removeAttribute('data-like');
        unlike.removeAttribute('aria-pressed');
        unlike.setAttribute('data-remove-like', '');
        unlike.setAttribute('aria-label', `Unlike ${bookmarkTitle(post)}`);
        unlike.title = 'Unlike post';
        unlike.querySelector('svg').setAttribute('fill', 'currentColor');
        card.querySelector('[data-remove-bookmark]').replaceWith(unlike);
        return card;
      });
      grid.replaceChildren(...cards);
      masonry.observe(cards);
      empty.hidden = cards.length > 0;
    }

    for (const [id, button] of buttons) {
      readLike(id, button);
      button.addEventListener('click', () => {
        const liked = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(liked));
        try { localStorage.setItem(keyPrefix + id, String(liked)); } catch {}
        button.closest('.post').querySelector('.post-status').textContent = '';
        if (!myProfile.hidden && !panel.hidden) drawLikes();
      });
    }
    grid.addEventListener('click', event => {
      const remove = event.target.closest('[data-remove-like]');
      if (!remove) return;
      const card = remove.closest('.bookmark-card');
      const nextId = (card.nextElementSibling || card.previousElementSibling)?.dataset.bookmarkId;
      buttons.get(card.dataset.bookmarkId).click();
      const next = [...grid.children].find(item => item.dataset.bookmarkId === nextId);
      (next?.querySelector('[data-remove-like]') || tab).focus();
    });
    window.addEventListener('storage', event => {
      if (event.storageArea !== localStorage || (event.key && !event.key.startsWith(keyPrefix))) return;
      for (const [id, button] of buttons) readLike(id, button);
      if (!myProfile.hidden && !panel.hidden) drawLikes();
    });
    return { render: drawLikes };
  }

  function setupBookmarks() {
    const key = 'otherside-bookmarks';
    const title = myProfile.querySelector('a[aria-controls="my-bookmarks"]');
    const filters = document.getElementById('bookmark-filters');
    const collectionBar = filters.parentElement;
    const editCollection = document.getElementById('edit-bookmark-collection');
    const editor = document.getElementById('collection-editor');
    const editorTitle = document.getElementById('collection-editor-title');
    const renameForm = document.getElementById('rename-collection');
    const deleteForm = document.getElementById('delete-collection');
    const renameField = renameForm.elements.namedItem('name');
    const memberFields = document.getElementById('collection-member-fields');
    const memberChoices = memberFields.querySelector('.bookmark-choices');
    const textThumbnail = document.getElementById('collection-text-thumbnail');
    const showDelete = renameForm.querySelector('[data-show-delete]');
    const keepCollection = deleteForm.querySelector('[data-keep-collection]');
    const grid = myBookmarks.querySelector('.bookmarks-grid');
    const masonry = setupMasonry(grid);
    const empty = myBookmarks.querySelector('.bookmarks-empty');
    const toast = document.querySelector('.bookmark-toast');
    const toastAction = toast.querySelector('.bookmark-toast-action');
    const toastMessage = toast.querySelector('.bookmark-toast-message');
    const status = document.getElementById('bookmark-status');
    const dialog = document.getElementById('bookmark-dialog');
    const form = dialog.querySelector('form');
    const choices = dialog.querySelector('.bookmark-choices');
    const collectionName = form.elements.namedItem('collection');
    const byId = new Map(posts.map(post => [post.dataset.post, post]));
    const bookmarkTemplate = document.getElementById('collection-bookmark');
    for (const [id, tile] of collectionTiles) {
      const caption = tile.querySelector('.collection-rollover');
      const button = bookmarkTemplate.content.firstElementChild.cloneNode(true);
      button.setAttribute('aria-label', `Save ${caption.querySelector('strong').textContent}`);
      button.title = 'Save collection item';
      caption.before(button);
      byId.set(id, tile);
    }
    let state = { saved: [], collections: [] };
    let selectedCollection = '';
    let editingCollection;
    let returnToCollectionFilters = false;
    let inMemoryOnly = false;
    let toastPost;
    let toastTimer;
    let dialogPost;

    function readState() {
      try {
        const stored = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(stored?.saved) && Array.isArray(stored.collections)) {
          return stored;
        }
        const saved = [...byId.keys()].filter(id => localStorage.getItem(`otherside-save-${id}`) === 'true');
        return { saved, collections: [] };
      } catch {
        return state;
      }
    }

    function writeState() {
      try {
        localStorage.setItem(key, JSON.stringify(state));
        inMemoryOnly = false;
        return true;
      } catch {
        inMemoryOnly = true;
        return false;
      }
    }

    function updateButtons() {
      for (const [id, item] of byId) {
        item.querySelector('[data-save]').setAttribute('aria-pressed', String(state.saved.includes(id)));
      }
    }

    function collectionCheckbox(value, text, checked) {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = value;
      checkbox.checked = checked;
      label.append(checkbox, text);
      return label;
    }

    function drawBookmarks() {
      const collection = state.collections.find(({ name }) => name === selectedCollection);
      selectedCollection = collection?.name ?? '';
      const names = ['', ...state.collections.map(({ name }) => name)];
      if (names.length !== filters.children.length || names.some((name, index) => filters.children[index].value !== name)) {
        filters.replaceChildren(...names.map(name => {
          const button = document.createElement('button');
          button.type = 'button';
          button.value = name;
          button.textContent = name || 'All';
          return button;
        }));
      }
      for (const button of filters.children) {
        button.setAttribute('aria-pressed', String(button.value === selectedCollection));
      }
      collectionBar.hidden = !state.collections.length;
      editCollection.hidden = !collection;
      if (collection) editCollection.setAttribute('aria-label', `Edit ${collection.name} collection`);
      const ids = collection?.posts ?? state.saved;
      const ordered = account.bookmarkOrder === 'oldest' ? [...state.saved].reverse() : state.saved;
      const cards = ordered.filter(id => ids.includes(id) && byId.has(id)).map(id => {
        const item = byId.get(id);
        const card = createSavedCard(item, id);
        card.querySelector('[data-remove-bookmark]').setAttribute('aria-label', `Remove bookmark for ${bookmarkTitle(item)}`);
        return card;
      });
      grid.replaceChildren(...cards);
      masonry.observe(cards);
      empty.hidden = cards.length > 0;
      empty.textContent = collection ? 'No bookmarks in this collection yet.' : 'No bookmarks yet. Save a post to find it here.';
    }

    function clearToast() {
      clearTimeout(toastTimer);
      if (dialog.open) dialog.close();
      toast.hidden = true;
      toastPost = undefined;
    }

    function scheduleToastDismissal() {
      clearTimeout(toastTimer);
      const hovered = window.matchMedia('(hover: hover)').matches && toast.matches(':hover');
      if (toast.hidden || dialog.open || hovered || toast.matches(':focus-within')) return;
      toastTimer = setTimeout(clearToast, 5000);
    }

    function toggleBookmark(id, button) {
      const saving = button.getAttribute('aria-pressed') === 'false';
      if (!inMemoryOnly) state = readState();
      if (saving) {
        if (!state.saved.includes(id)) state.saved.unshift(id);
      } else {
        state.saved = state.saved.filter(saved => saved !== id);
        for (const collection of state.collections) collection.posts = collection.posts.filter(saved => saved !== id);
      }
      const persisted = writeState();
      updateButtons();
      clearToast();
      status.textContent = saving ? (persisted ? 'Added to Favorites' : 'Added to Favorites for this visit') : 'Bookmark removed';
      if (saving) {
        toastPost = id;
        toastMessage.textContent = status.textContent;
        (button.closest('.post-actions') || button).after(toast);
        toast.hidden = false;
        scheduleToastDismissal();
      }
    }

    function openCollections(id) {
      if (!state.saved.includes(id)) return;
      dialogPost = id;
      form.reset();
      dialog.querySelector('#bookmark-dialog-post').textContent = bookmarkTitle(byId.get(id));
      choices.replaceChildren(...state.collections.map(({ name, posts: members }) =>
        collectionCheckbox(name, name, members.includes(id))));
      choices.parentElement.hidden = !choices.childElementCount;
      dialog.showModal();
      scheduleToastDismissal();
    }

    state = readState();
    updateButtons();
    for (const [id, item] of byId) {
      const button = item.querySelector('[data-save]');
      button.addEventListener('click', () => toggleBookmark(id, button));
    }
    filters.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.value === selectedCollection) return;
      selectedCollection = button.value;
      drawBookmarks();
    });
    function showCollectionEditor(name) {
      editingCollection = name;
      returnToCollectionFilters = false;
      renameField.value = name;
      renameField.setCustomValidity('');
      editorTitle.textContent = name ? 'Edit collection' : 'Create collection';
      renameForm.hidden = false;
      deleteForm.hidden = true;
      showDelete.hidden = !name;
      const members = new Set(state.collections.find(collection => collection.name === name)?.posts);
      memberChoices.replaceChildren(...state.saved.filter(id => byId.has(id)).map(id => {
        const item = byId.get(id);
        const text = bookmarkTitle(item);
        const choice = collectionCheckbox(id, text, members.has(id));
        choice.classList.add('collection-item');
        const caption = document.createElement('span');
        caption.className = 'collection-member-title';
        caption.textContent = text;
        caption.title = text;
        const image = item.querySelector('.post-preview img, .collection-art img');
        let art;
        if (image) {
          art = document.createElement('span');
          art.className = 'collection-art';
          const thumbnail = new Image(40, 40);
          thumbnail.alt = '';
          thumbnail.loading = 'lazy';
          thumbnail.decoding = 'async';
          if (image.srcset) {
            thumbnail.sizes = '40px';
            thumbnail.srcset = image.srcset;
          }
          thumbnail.src = image.src;
          art.append(thumbnail);
        } else {
          art = textThumbnail.content.firstElementChild.cloneNode(true);
        }
        choice.replaceChildren(choice.querySelector('input'), art, caption);
        return choice;
      }));
      memberFields.hidden = !memberChoices.childElementCount;
      editor.showModal();
      renameField.focus();
    }
    createCollection.addEventListener('click', () => showCollectionEditor(''));
    editCollection.addEventListener('click', () => showCollectionEditor(selectedCollection));
    renameField.addEventListener('input', () => renameField.setCustomValidity(''));
    renameForm.querySelector('[data-cancel-edit]').addEventListener('click', () => editor.close());
    showDelete.addEventListener('click', () => {
      editorTitle.textContent = 'Delete collection?';
      deleteForm.querySelector('p').textContent = `“${editingCollection}” will be removed. Its posts will stay in Favorites.`;
      renameForm.hidden = true;
      deleteForm.hidden = false;
      keepCollection.focus();
    });
    keepCollection.addEventListener('click', () => {
      editorTitle.textContent = 'Edit collection';
      deleteForm.hidden = true;
      renameForm.hidden = false;
      showDelete.focus();
    });
    editor.addEventListener('submit', event => {
      event.preventDefault();
      if (!inMemoryOnly) state = readState();
      const collection = state.collections.find(({ name }) => name === editingCollection);
      if (editingCollection && !collection) {
        status.textContent = 'This collection is no longer available.';
        drawBookmarks();
        editor.close();
        return;
      }
      const removing = event.target === deleteForm;
      const action = removing ? 'deleted' : collection ? 'updated' : 'created';
      if (removing) {
        state.collections = state.collections.filter(item => item !== collection);
        if (selectedCollection === editingCollection) selectedCollection = '';
        returnToCollectionFilters = true;
      } else {
        const name = renameField.value.trim();
        const duplicate = state.collections.some(item => item !== collection && item.name.toLowerCase() === name.toLowerCase());
        if (!name || duplicate) {
          renameField.setCustomValidity(duplicate ? 'A collection already uses that name.' : 'Enter a collection name.');
          renameField.reportValidity();
          return;
        }
        const visibleIds = new Set([...memberChoices.querySelectorAll('input')].map(input => input.value));
        const checked = new Set([...memberChoices.querySelectorAll(':checked')].map(input => input.value));
        const members = (collection?.posts ?? []).filter(id => !visibleIds.has(id));
        members.push(...state.saved.filter(id => checked.has(id)));
        if (collection) {
          collection.name = name;
          collection.posts = members;
        } else {
          state.collections.push({ name, posts: members });
        }
        if (!collection || selectedCollection === editingCollection) selectedCollection = name;
        if (collection) editingCollection = name;
      }
      const saved = writeState();
      status.textContent = `Collection ${action}${saved ? '' : ' for this visit'}.`;
      drawBookmarks();
      editor.close();
    });
    editor.addEventListener('close', () => {
      if (location.hash !== '#my-profile/bookmarks') return;
      const activeFilter = returnToCollectionFilters && !collectionBar.hidden && filters.querySelector('[aria-pressed="true"]');
      const edit = editingCollection && !editCollection.hidden && editCollection;
      (activeFilter || edit || createCollection).focus({ preventScroll: true });
    });
    window.addEventListener('hashchange', () => {
      if (editor.open && location.hash !== '#my-profile/bookmarks') editor.close();
    });
    grid.addEventListener('click', event => {
      const button = event.target.closest('[data-remove-bookmark]');
      if (!button) return;
      const card = button.closest('.bookmark-card');
      const next = card.nextElementSibling || card.previousElementSibling;
      toggleBookmark(card.dataset.bookmarkId, button);
      drawBookmarks();
      const nextCard = [...grid.children].find(item => item.dataset.bookmarkId === next?.dataset.bookmarkId);
      (nextCard?.querySelector('[data-remove-bookmark]') || title).focus();
    });
    for (const event of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) {
      toast.addEventListener(event, () => queueMicrotask(scheduleToastDismissal));
    }
    toastAction.addEventListener('click', () => openCollections(toastPost));
    toast.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      byId.get(toastPost)?.querySelector('[data-save]').focus();
      clearToast();
    });
    form.querySelector('[data-bookmark-cancel]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      if (!toast.hidden) toastAction.focus({ preventScroll: true });
      scheduleToastDismissal();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!inMemoryOnly) state = readState();
      if (!state.saved.includes(dialogPost)) {
        dialog.close();
        return;
      }
      const chosen = new Set([...choices.querySelectorAll(':checked')].map(choice => choice.value));
      const name = collectionName.value.trim();
      if (name) {
        const existing = state.collections.find(collection => collection.name.toLowerCase() === name.toLowerCase());
        if (!existing) state.collections.push({ name, posts: [] });
        chosen.add(existing?.name ?? name);
      }
      const options = new Set([...choices.querySelectorAll('input')].map(choice => choice.value));
      for (const collection of state.collections) {
        if (chosen.has(collection.name) && !collection.posts.includes(dialogPost)) collection.posts.push(dialogPost);
        if (!chosen.has(collection.name) && options.has(collection.name)) collection.posts = collection.posts.filter(id => id !== dialogPost);
      }
      const persisted = writeState();
      status.textContent = persisted ? 'Collections updated' : 'Collections updated for this visit';
      dialog.close();
      toastMessage.textContent = status.textContent;
    });
    window.addEventListener('storage', event => {
      if (inMemoryOnly || (event.key && event.key !== key && !event.key.startsWith('otherside-save-')) || event.storageArea !== localStorage) return;
      state = readState();
      updateButtons();
      if (toastPost && !state.saved.includes(toastPost)) clearToast();
      if (!myProfile.hidden && !myBookmarks.hidden) drawBookmarks();
    });
    function openBookmarks() {
      selectedCollection = '';
      if (!inMemoryOnly) {
        state = readState();
        updateButtons();
      }
      drawBookmarks();
    }
    return { open: openBookmarks, render: drawBookmarks, clearToast };
  }

  posts.forEach(post => {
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
    payload.set('access_key', contactForm.elements.namedItem('access_key').value);
    const response = await fetch(contactForm.action, {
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
    { id: 'claudia', name: 'Claudia Ochoa', handle: 'claudiaochoa', image: '/images/claudia-ochoa-mural-avatar.webp' }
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
  const conversationArtwork = document.getElementById('conversation-empty-artwork');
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
    const copy = {
      requests: ['Hello, stranger.', 'You never know who might cross\nyour path. Messages from someone\nnew will appear here.', 'Back to conversations'],
      archived: ['Until next time.', 'Some conversations can wait.\nThe ones you tuck away will be here whenever you need them.', 'Back to conversations'],
      search: ['No echoes here.', 'Try another name or clear your search to find your conversations.', 'Clear search'],
      all: ['Anybody out there?', "It's a little quiet around here.\nYou can always pick up where\nyou left\u00a0off.", onlyArchived ? 'View archived conversations' : 'Start a conversation']
    };
    const [title, description, action] = copy[state] || copy.all;
    empty.dataset.state = state;
    const artwork = conversationArtwork.content;
    const illustration = artwork.querySelector(`[data-artwork="${state}"]`) || artwork.firstElementChild;
    empty.querySelector('.conversation-zero-art').replaceChildren(illustration.cloneNode(true));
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
    document.getElementById('my-following-count').textContent = following ? '1' : '0';
  }
  updateFollow();
  follow.addEventListener('click', () => {
    following = !following;
    updateFollow();
    try { localStorage.setItem('otherside-follow-claudia', String(following)); } catch {}
    status.textContent = '';
  });
})();
