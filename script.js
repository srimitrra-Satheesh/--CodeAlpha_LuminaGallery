(() => {
  'use strict';

  /* ========================================================================
     1. Responsive Navbar (Inline vs. Native Popover) & Scrollspy
     ======================================================================== */
  const header = document.getElementById('site-header');
  const headerInner = header?.querySelector('.header-inner');
  const siteNav = header?.querySelector('.site-nav');
  const siteMenu = document.getElementById('site-menu');
  const navLinks = Array.from(siteMenu?.querySelectorAll('a[href^="#"]') ?? []);

  let lastMeasuredWidth = 0;

  function updateNavLayout() {
    if (!header || !headerInner || !siteMenu) return;

    const currentWidth = header.clientWidth;
    const isCurrentlyWide = header.classList.contains('is-wide');

    // Avoid thrashing layout on every shrink when already collapsed
    if (!isCurrentlyWide && currentWidth <= lastMeasuredWidth && lastMeasuredWidth !== 0) {
      return;
    }

    const wasPopoverOpen = !isCurrentlyWide && siteMenu.matches(':popover-open');

    header.classList.add('is-measuring');
    header.classList.add('is-wide');
    siteMenu.removeAttribute('popover');

    const fitsInline = headerInner.scrollWidth <= headerInner.clientWidth + 1;
    lastMeasuredWidth = currentWidth;

    if (fitsInline) {
      header.classList.add('is-wide');
      siteMenu.removeAttribute('popover');
    } else {
      header.classList.remove('is-wide');
      siteMenu.setAttribute('popover', 'auto');
      if (wasPopoverOpen && typeof siteMenu.showPopover === 'function') {
        try {
          siteMenu.showPopover();
        } catch {
          // Ignore if popover is unavailable or already open
        }
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  }

  if (header && siteNav && siteMenu) {
    updateNavLayout();

    if ('ResizeObserver' in window) {
      const resizeObserver = new ResizeObserver(() => updateNavLayout());
      resizeObserver.observe(header);
      resizeObserver.observe(siteMenu);
    } else {
      window.addEventListener('resize', updateNavLayout);
    }

    // Close mobile popover when clicking any navigation link
    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (!header.classList.contains('is-wide') && typeof siteMenu.hidePopover === 'function') {
          try {
            if (siteMenu.matches(':popover-open')) {
              siteMenu.hidePopover();
            }
          } catch {
            // Safe no-op
          }
        }
      });
    });
  }

  // Sticky header elevation & active navigation link state
  function updateScrollState() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  }

  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();

  const observedSections = ['hero', 'gallery', 'collections', 'about']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function setActiveNavLink(targetId) {
    navLinks.forEach((link) => {
      const href = link.getAttribute('href');
      if (href === `#${targetId}`) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  if ('IntersectionObserver' in window && observedSections.length > 0) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveNavLink(visible[0].target.id);
        }
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: [0.1, 0.4] }
    );

    observedSections.forEach((section) => sectionObserver.observe(section));
  }

  /* ========================================================================
     2. Image Fallback Handler (Graceful Offline / Error Protection)
     ======================================================================== */
  function buildPlaceholderDataUri(title, category) {
    const safeTitle = String(title || 'Curated Frame').replace(/[<>&"]/g, '');
    const safeCat = String(category || 'Gallery').replace(/[<>&"]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="853" viewBox="0 0 1280 853">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1b1d21"/>
          <stop offset="100%" stop-color="#2c2623"/>
        </linearGradient>
      </defs>
      <rect width="1280" height="853" fill="url(#g)"/>
      <circle cx="640" cy="380" r="64" fill="none" stroke="#c85a32" stroke-width="4"/>
      <text x="640" y="500" text-anchor="middle" fill="#f7f5f0" font-family="Georgia, serif" font-size="38">${safeTitle}</text>
      <text x="640" y="545" text-anchor="middle" fill="#b7b3aa" font-family="sans-serif" font-size="22">${safeCat}</text>
    </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }

  const galleryItems = Array.from(document.querySelectorAll('.gallery-item'));
  const galleryCards = Array.from(document.querySelectorAll('.gallery-card'));

  galleryCards.forEach((card) => {
    const img = card.querySelector('img');
    if (!img) return;
    const applyFallback = () => {
      if (img.dataset.fallbackApplied === 'true') return;
      img.dataset.fallbackApplied = 'true';
      img.src = buildPlaceholderDataUri(card.dataset.title, card.dataset.category);
    };
    img.addEventListener('error', applyFallback);
    if (img.complete && img.naturalWidth === 0) {
      applyFallback();
    }
  });

  /* ========================================================================
     Theme Toggle (Light / Dark Mode)
     ======================================================================== */

  const themeToggle = document.getElementById('theme-toggle');
  const themeLabel = themeToggle?.querySelector('.theme-toggle-label');

  function setTheme(theme) {
    const selectedTheme = theme === 'dark' ? 'dark' : 'light';

    document.documentElement.setAttribute('data-theme', selectedTheme);

    if (themeToggle) {
      const isDark = selectedTheme === 'dark';

      themeToggle.setAttribute(
        'aria-label',
        isDark ? 'Switch to light theme' : 'Switch to dark theme'
      );

      themeToggle.setAttribute('aria-pressed', String(isDark));

      if (themeLabel) {
        themeLabel.textContent = isDark ? 'Light' : 'Dark';
      }
    }

    try {
      localStorage.setItem('gallery-theme', selectedTheme);
    } catch (error) {
      console.warn('Could not save theme preference:', error);
    }
  }

  let savedTheme = 'light';

  try {
    savedTheme = localStorage.getItem('gallery-theme') || 'light';
  } catch (error) {
    console.warn('Could not read saved theme:', error);
  }

  setTheme(savedTheme);

  themeToggle?.addEventListener('click', () => {
    const currentTheme =
      document.documentElement.getAttribute('data-theme') || 'light';

    setTheme(currentTheme === 'dark' ? 'light' : 'dark');
  });

  /* ========================================================================
   3. Category Filtering + Image Search
   ======================================================================== */

  const filterButtons = Array.from(document.querySelectorAll('.filter-btn'));
  const footerFilterLinks = Array.from(document.querySelectorAll('[data-footer-filter]'));
  const galleryStatus = document.getElementById('gallery-status');
  const gallerySection = document.getElementById('gallery');

  const searchInput = document.getElementById('gallery-search');
  const clearSearchBtn = document.getElementById('clear-search-btn');
  const emptyState = document.getElementById('gallery-empty');
  const emptyResetBtn = document.getElementById('empty-reset-btn');

  const categoryLabels = {
    all: 'all collections',
    nature: 'Nature',
    travel: 'Travel',
    architecture: 'Architecture',
    animals: 'Animals',
  };

  let activeFilter = 'all';
  let searchQuery = '';

  function getVisibleCards() {
    return galleryItems
      .filter((item) => !item.hidden)
      .map((item) => item.querySelector('.gallery-card'))
      .filter(Boolean);
  }

  function applyGalleryFilters() {
    const query = searchQuery.trim().toLowerCase();
    let visibleCount = 0;

    galleryItems.forEach((item) => {
      const card = item.querySelector('.gallery-card');

      if (!card) {
        item.hidden = true;
        return;
      }

      const category = (item.dataset.category || card.dataset.category || '').toLowerCase();
      const title = (card.dataset.title || '').toLowerCase();
      const description = (card.dataset.description || '').toLowerCase();

      const matchesCategory =
        activeFilter === 'all' || category === activeFilter;

      const matchesSearch =
        !query ||
        title.includes(query) ||
        description.includes(query) ||
        category.includes(query);

      const matches = matchesCategory && matchesSearch;

      item.hidden = !matches;
      item.classList.remove('is-entering');

      if (matches) {
        item.style.setProperty('--stagger', String(visibleCount));
        void item.offsetWidth;
        item.classList.add('is-entering');
        visibleCount++;
      }
    });

    if (galleryStatus) {
      const label = categoryLabels[activeFilter] || activeFilter;

      galleryStatus.textContent = query
        ? `Found ${visibleCount} photographs for "${searchQuery.trim()}"`
        : activeFilter === 'all'
          ? `Showing all ${visibleCount} photographs`
          : `Showing ${visibleCount} photographs in ${label}`;
    }

    if (emptyState) {
      emptyState.hidden = visibleCount !== 0;
    }

    if (clearSearchBtn) {
      clearSearchBtn.hidden = !searchQuery;
    }

    if (lightbox?.open) {
      const visibleCards = getVisibleCards();

      if (visibleCards.length === 0) {
        closeTopLayer(lightbox);
      } else {
        currentLightboxIndex = Math.min(
          currentLightboxIndex,
          visibleCards.length - 1
        );
        renderLightboxSlide(currentLightboxIndex);
      }
    }
  }

  function applyFilter(filterKey) {
    activeFilter = filterKey;

    filterButtons.forEach((btn) => {
      const isMatch = btn.dataset.filter === filterKey;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    });

    applyGalleryFilters();
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyFilter(btn.dataset.filter || 'all');
    });
  });

  footerFilterLinks.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyFilter(btn.dataset.footerFilter || 'all');

      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      gallerySection?.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  });

  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value;
    applyGalleryFilters();
  });

  clearSearchBtn?.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }

    searchQuery = '';
    applyGalleryFilters();
  });

  emptyResetBtn?.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
    }

    searchQuery = '';
    applyFilter('all');
  });

  /* ========================================================================
     4. Native Modal Lightbox (Next/Prev, Close, Escape, Swipe, Top-Layer Exit)
     ======================================================================== */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxFigure = document.getElementById('lightbox-figure');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxCategory = document.getElementById('lightbox-category');
  const lightboxLocation = document.getElementById('lightbox-location');
  const lightboxDescription = document.getElementById('lightbox-description');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const lightboxCloseBtn = document.getElementById('lightbox-close');
  const lightboxPrevBtn = document.getElementById('lightbox-prev');
  const lightboxNextBtn = document.getElementById('lightbox-next');
  const heroSpotlightBtn = document.getElementById('hero-spotlight-btn');
  /* ========================================================================
   Image Download Feature
   ======================================================================== */

  const lightboxDownloadBtn = document.getElementById('lightbox-download');
  const downloadStatus = document.getElementById('lightbox-download-status');

  function showDownloadMessage(message) {
    if (!downloadStatus) return;
    downloadStatus.textContent = message;
    downloadStatus.hidden = false;
  }

  function makeSafeFilename(title) {
    const safeTitle = (title || 'gallery-image')
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 80);

    return `${safeTitle || 'gallery-image'}.jpg`;
  }

  async function downloadCurrentImage() {
    if (!lightboxImg?.src) {
      showDownloadMessage('No image is currently available to download.');
      return;
    }

    if (downloadStatus) {
      downloadStatus.hidden = true;
      downloadStatus.textContent = '';
    }

    const imageUrl = lightboxImg.currentSrc || lightboxImg.src;
    const filename = makeSafeFilename(lightboxTitle?.textContent);

    if (imageUrl.startsWith('data:image/svg+xml')) {
      showDownloadMessage('This is a placeholder image and cannot be downloaded.');
      return;
    }

    if (lightboxDownloadBtn) lightboxDownloadBtn.disabled = true;

    try {
      const response = await fetch(imageUrl, {
        mode: 'cors',
        credentials: 'omit',
      });

      if (!response.ok) {
        throw new Error(`Image request failed: ${response.status}`);
      }

      const blob = await response.blob();

      if (!blob.type.startsWith('image/')) {
        throw new Error('The file is not a supported image.');
      }

      const objectUrl = URL.createObjectURL(blob);
      const downloadLink = document.createElement('a');

      downloadLink.href = objectUrl;
      downloadLink.download = filename;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();

      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      showDownloadMessage('Your image download has started.');
    } catch (error) {
      console.warn('Image download failed:', error);
      showDownloadMessage(
        'Download unavailable. This image host may block downloads. Try opening the image in a new tab.'
      );
    } finally {
      if (lightboxDownloadBtn) {
        lightboxDownloadBtn.disabled = false;
      }
    }
  }

  lightboxDownloadBtn?.addEventListener('click', downloadCurrentImage);

  let currentLightboxIndex = 0;

  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
  }

  async function closeTopLayer(dialogEl) {
    if (!dialogEl || !dialogEl.open) return;

    if (!supportsTopLayerExit()) {
      dialogEl.setAttribute('data-closing', '');
      const animations = dialogEl.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((anim) => anim.finished)),
          new Promise((resolve) => setTimeout(resolve, 450)),
        ]);
      }
      if (!dialogEl.hasAttribute('data-closing')) return;
      dialogEl.removeAttribute('data-closing');
    }

    dialogEl.close();
  }

  function preloadAdjacent(visibleCards, index) {
    if (visibleCards.length <= 1) return;
    const prevIdx = (index - 1 + visibleCards.length) % visibleCards.length;
    const nextIdx = (index + 1) % visibleCards.length;
    [prevIdx, nextIdx].forEach((idx) => {
      const src = visibleCards[idx]?.querySelector('img')?.currentSrc || visibleCards[idx]?.querySelector('img')?.src;
      if (src) {
        const preload = new Image();
        preload.referrerPolicy = 'no-referrer';
        preload.src = src;
      }
    });
  }

  function renderLightboxSlide(index, animateSwap = false) {
    const visibleCards = getVisibleCards();
    if (visibleCards.length === 0) return;

    const normalizedIndex = ((index % visibleCards.length) + visibleCards.length) % visibleCards.length;
    currentLightboxIndex = normalizedIndex;

    const card = visibleCards[normalizedIndex];
    const cardImg = card.querySelector('img');
    const title = card.dataset.title || '';
    const category = card.dataset.category || '';
    const location = card.dataset.location || '';
    const description = card.dataset.description || '';

    if (animateSwap && lightboxFigure) {
      lightboxFigure.classList.remove('is-swapping');
      void lightboxFigure.offsetWidth;
      lightboxFigure.classList.add('is-swapping');
    }

    if (lightboxImg && cardImg) {
      lightboxImg.dataset.fallbackApplied = '';
      lightboxImg.dataset.title = title;
      lightboxImg.dataset.category = category;
      lightboxImg.src = cardImg.currentSrc || cardImg.src;
      lightboxImg.alt = cardImg.alt || title;
    }

    if (lightboxTitle) lightboxTitle.textContent = title;
    if (downloadStatus) {
      downloadStatus.hidden = true;
      downloadStatus.textContent = '';
    }
    if (lightboxCategory) lightboxCategory.textContent = category;
    if (lightboxLocation) lightboxLocation.textContent = location;
    if (lightboxDescription) lightboxDescription.textContent = description;
    if (lightboxCounter) lightboxCounter.textContent = `${normalizedIndex + 1} / ${visibleCards.length}`;

    const hasMultiple = visibleCards.length > 1;
    if (lightboxPrevBtn) lightboxPrevBtn.disabled = !hasMultiple;
    if (lightboxNextBtn) lightboxNextBtn.disabled = !hasMultiple;

    preloadAdjacent(visibleCards, normalizedIndex);
  }

  function openLightboxForCard(card) {
    if (!lightbox || !card) return;
    const visibleCards = getVisibleCards();
    const index = visibleCards.indexOf(card);
    if (index === -1) return;

    lightbox.removeAttribute('data-closing');
    renderLightboxSlide(index, false);

    if (!lightbox.open) {
      lightbox.showModal();
    }
    lightboxCloseBtn?.focus({ preventScroll: true });
  }

  function showNextSlide() {
    renderLightboxSlide(currentLightboxIndex + 1, true);
  }

  function showPrevSlide() {
    renderLightboxSlide(currentLightboxIndex - 1, true);
  }

  galleryCards.forEach((card) => {
    card.addEventListener('click', () => openLightboxForCard(card));
  });

  heroSpotlightBtn?.addEventListener('click', () => {
    const visibleCards = getVisibleCards();
    if (visibleCards.length > 0) {
      openLightboxForCard(visibleCards[0]);
    } else {
      applyFilter('all');
      const allVisible = getVisibleCards();
      if (allVisible[0]) openLightboxForCard(allVisible[0]);
    }
  });

  lightboxNextBtn?.addEventListener('click', showNextSlide);
  lightboxPrevBtn?.addEventListener('click', showPrevSlide);
  lightboxCloseBtn?.addEventListener('click', () => closeTopLayer(lightbox));

  lightboxImg?.addEventListener('error', () => {
    if (!lightboxImg.getAttribute('src') || lightboxImg.dataset.fallbackApplied === 'true') return;
    lightboxImg.dataset.fallbackApplied = 'true';
    lightboxImg.src = buildPlaceholderDataUri(lightboxImg.dataset.title, lightboxImg.dataset.category);
  });

  if (lightbox) {
    // Route Esc and close requests through smooth exit helper
    lightbox.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeTopLayer(lightbox);
    });

    lightbox.addEventListener('close', () => {
      lightbox.returnValue = '';
      lightbox.removeAttribute('data-closing');
    });

    // Fallback light-dismiss for browsers without native closedby="any"
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutsideDialog = (event) => {
        const rect = lightbox.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };

      let pressedOutside = false;
      lightbox.addEventListener('pointerdown', (event) => {
        pressedOutside = isOutsideDialog(event);
      });
      lightbox.addEventListener('pointerup', (event) => {
        if (pressedOutside && isOutsideDialog(event)) {
          closeTopLayer(lightbox);
        }
        pressedOutside = false;
      });
    }

    // Keyboard navigation (ArrowLeft / ArrowRight) while lightbox is open
    lightbox.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        showNextSlide();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        showPrevSlide();
      }
    });

    // Touch swipe navigation inside lightbox
    let touchStartX = 0;
    let touchStartY = 0;
    lightbox.addEventListener(
      'touchstart',
      (event) => {
        if (event.touches.length !== 1) return;
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
      },
      { passive: true }
    );

    lightbox.addEventListener(
      'touchend',
      (event) => {
        if (event.changedTouches.length !== 1) return;
        const dx = event.changedTouches[0].clientX - touchStartX;
        const dy = event.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0) {
            showNextSlide();
          } else {
            showPrevSlide();
          }
        }
      },
      { passive: true }
    );
  }
})();
