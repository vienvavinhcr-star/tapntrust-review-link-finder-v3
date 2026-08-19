const APP_VERSION = '3.1.0';

const STORAGE = {
  apiKey: 'tnt-review-finder-api-key',
  history: 'tnt-review-finder-history-v2',
};

const state = {
  apiKey: localStorage.getItem(STORAGE.apiKey) || '',
  selected: null,
  mapsLoaded: false,
  placesLoaded: false,
  locationBias: null,
  sessionToken: null,
  placesLib: null,
  requestSerial: 0,
  searchTimer: null,
  lastError: 'None',
};

const $ = (selector) => document.querySelector(selector);

const els = {
  apiStatus: $('#apiStatus'),
  businessSearch: $('#businessSearch'),
  clearSearchButton: $('#clearSearchButton'),
  searchState: $('#searchState'),
  suggestions: $('#suggestions'),
  selectedSection: $('#selectedSection'),
  businessName: $('#businessName'),
  businessAddress: $('#businessAddress'),
  placeId: $('#placeId'),
  reviewLink: $('#reviewLink'),
  reviewLinkUnavailable: $('#reviewLinkUnavailable'),
  copyReviewButton: $('#copyReviewButton'),
  openReviewButton: $('#openReviewButton'),
  copyPlaceIdButton: $('#copyPlaceIdButton'),
  openMapsButton: $('#openMapsButton'),
  shareButton: $('#shareButton'),
  clearSelectionButton: $('#clearSelectionButton'),
  historyList: $('#historyList'),
  emptyHistory: $('#emptyHistory'),
  clearHistoryButton: $('#clearHistoryButton'),
  locationButton: $('#locationButton'),
  locationButtonLabel: $('#locationButtonLabel'),
  settingsButton: $('#settingsButton'),
  settingsDialog: $('#settingsDialog'),
  apiKeyInput: $('#apiKeyInput'),
  toggleKeyButton: $('#toggleKeyButton'),
  saveKeyButton: $('#saveKeyButton'),
  deleteKeyButton: $('#deleteKeyButton'),
  resetCacheButton: $('#resetCacheButton'),
  toast: $('#toast'),
  connectionLabel: $('#connectionLabel'),
  diagOrigin: $('#diagOrigin'),
  diagKey: $('#diagKey'),
  diagMaps: $('#diagMaps'),
  diagPlaces: $('#diagPlaces'),
  diagError: $('#diagError'),
};

function updateDiagnostics() {
  els.diagOrigin.textContent = location.origin + location.pathname;
  els.diagKey.textContent = state.apiKey ? 'Yes' : 'No';
  els.diagMaps.textContent = state.mapsLoaded ? 'Yes' : 'No';
  els.diagPlaces.textContent = state.placesLoaded ? 'Yes' : 'No';
  els.diagError.textContent = state.lastError || 'None';
}

function setLastError(error) {
  state.lastError = error ? String(error?.message || error) : 'None';
  updateDiagnostics();
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove('show'), 1900);
}

function setApiStatus(message, type = 'warning') {
  if (!message) {
    els.apiStatus.hidden = true;
    els.apiStatus.textContent = '';
    return;
  }

  els.apiStatus.textContent = message;
  els.apiStatus.hidden = false;
  els.apiStatus.className = `status-box ${type === 'error' ? 'status-error' : 'status-warning'}`;
}

function setSearchState(message = '') {
  els.searchState.textContent = message;
  els.searchState.hidden = !message;
}

function cleanGoogleReviewLink(url) {
  if (!url) return '';

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    const isGoogleHost =
      host === 'google.com' ||
      host.endsWith('.google.com');

    const isGoogleMapsLink =
      isGoogleHost &&
      parsed.pathname.startsWith('/maps/');

    if (!isGoogleMapsLink) {
      return url;
    }

    // Google Places đôi khi thêm g_mp vào writeAReviewURI.
    // Parameter này làm URL dài hơn đáng kể.
    // Chỉ xoá riêng g_mp, giữ nguyên toàn bộ phần review destination.
    parsed.searchParams.delete('g_mp');

    return parsed.toString();
  } catch {
    return url;
  }
}

async function copyText(value, successMessage = 'Copied') {
  if (!value) return;

  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const ta = document.createElement('textarea');

    ta.value = value;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';

    document.body.appendChild(ta);

    ta.select();
    document.execCommand('copy');

    ta.remove();
  }

  showToast(successMessage);
}

function loadHistory() {
  try {
    const items = JSON.parse(
      localStorage.getItem(STORAGE.history) || '[]'
    );

    return Array.isArray(items)
      ? items.map(item => ({
          ...item,
          reviewLink: cleanGoogleReviewLink(
            item.reviewLink || ''
          ),
        }))
      : [];
  } catch {
    return [];
  }
}

function saveHistoryItem(item) {
  const existing = loadHistory().filter(
    entry => entry.placeId !== item.placeId
  );

  existing.unshift({
    ...item,
    savedAt: Date.now(),
  });

  localStorage.setItem(
    STORAGE.history,
    JSON.stringify(existing.slice(0, 20))
  );

  renderHistory();
}

function renderHistory() {
  const history = loadHistory();

  els.historyList.replaceChildren();

  els.emptyHistory.hidden = history.length > 0;
  els.clearHistoryButton.hidden = history.length === 0;

  for (const item of history) {
    const row = document.createElement('div');
    row.className = 'history-row';

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'history-main';

    const name = document.createElement('span');
    name.className = 'history-name';
    name.textContent =
      item.name ||
      'Unnamed business';

    const address = document.createElement('span');
    address.className = 'history-address';
    address.textContent =
      item.address ||
      item.placeId;

    main.append(name, address);

    main.addEventListener('click', () => {
      state.selected = item;

      renderSelected();

      els.selectedSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'history-copy';

    copy.textContent =
      item.reviewLink
        ? 'Copy link'
        : 'Place ID';

    copy.addEventListener('click', () =>
      copyText(
        item.reviewLink || item.placeId,
        item.reviewLink
          ? 'Review link copied'
          : 'Place ID copied'
      )
    );

    row.append(main, copy);

    els.historyList.appendChild(row);
  }
}

function renderSelected() {
  const item = state.selected;

  if (!item) {
    els.selectedSection.hidden = true;
    return;
  }

  els.businessName.textContent =
    item.name ||
    'Unnamed business';

  els.businessAddress.textContent =
    item.address ||
    'Address unavailable';

  els.placeId.textContent =
    item.placeId ||
    'Unavailable';

  els.reviewLink.textContent =
    item.reviewLink ||
    'Direct review link not returned';

  const hasReview =
    Boolean(item.reviewLink);

  els.reviewLinkUnavailable.hidden =
    hasReview;

  els.copyReviewButton.disabled =
    !hasReview;

  els.openReviewButton.disabled =
    !hasReview;

  els.openMapsButton.disabled =
    !item.mapsLink;

  els.shareButton.disabled =
    !(item.reviewLink || item.mapsLink);

  els.selectedSection.hidden =
    false;
}

function loadGoogleMaps(apiKey) {
  return new Promise((resolve, reject) => {
    if (window.google?.maps?.importLibrary) {
      return resolve();
    }

    const callbackName =
      `__tntMapsLoaded_${Date.now()}`;

    window[callbackName] = () => {
      try {
        delete window[callbackName];
      } catch {}

      resolve();
    };

    const script =
      document.createElement('script');

    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async&v=weekly&callback=${callbackName}`;

    script.async = true;

    script.onerror = () =>
      reject(
        new Error(
          'Maps JavaScript API failed to load. Check the browser API key and HTTP referrer restriction.'
        )
      );

    document.head.appendChild(script);
  });
}

async function ensureGoogleReady() {
  if (!state.apiKey) {
    throw new Error(
      'No API key saved.'
    );
  }

  if (!state.mapsLoaded) {
    await loadGoogleMaps(
      state.apiKey
    );

    state.mapsLoaded = true;
  }

  if (!state.placesLoaded) {
    const lib =
      await google.maps.importLibrary(
        'places'
      );

    state.placesLib = lib;
    state.placesLoaded = true;

    state.sessionToken =
      new lib.AutocompleteSessionToken();
  }

  setLastError(null);

  updateDiagnostics();
}

function humanError(error) {
  const raw =
    String(
      error?.message ||
      error ||
      ''
    );

  const low =
    raw.toLowerCase();

  if (low.includes('billing')) {
    return 'Google rejected the request because billing is not active for this project.';
  }

  if (
    low.includes('referer') ||
    low.includes('referrer') ||
    low.includes('not authorized')
  ) {
    return `This API key is not authorised for this exact website: ${location.origin}${location.pathname}`;
  }

  if (
    low.includes('api key') ||
    low.includes('apikey')
  ) {
    return 'The Google Maps API key is invalid or blocked by its restrictions.';
  }

  if (
    low.includes('places api')
  ) {
    return 'Places API (New) is not enabled or not allowed by this API key.';
  }

  return (
    raw ||
    'Google Places search failed.'
  );
}

async function initialiseSearch() {
  setApiStatus('');

  updateDiagnostics();

  if (!state.apiKey) {
    setApiStatus(
      'Add your restricted Google Maps browser API key in Settings to enable live business search.'
    );

    return;
  }

  setSearchState(
    'Connecting to Google Places…'
  );

  try {
    await ensureGoogleReady();

    setSearchState('');

    setApiStatus('');

    els.businessSearch.disabled =
      false;
  } catch (error) {
    console.error(error);

    setLastError(error);

    setSearchState('');

    setApiStatus(
      humanError(error),
      'error'
    );
  }
}

function newAutocompleteSession() {
  if (
    state.placesLib?.AutocompleteSessionToken
  ) {
    state.sessionToken =
      new state.placesLib.AutocompleteSessionToken();
  }
}

function renderSuggestions(items) {
  els.suggestions.replaceChildren();

  for (const prediction of items) {
    const button =
      document.createElement('button');

    button.type = 'button';

    button.className =
      'suggestion';

    button.setAttribute(
      'role',
      'option'
    );

    const pin =
      document.createElement('span');

    pin.className =
      'suggestion-pin';

    pin.textContent =
      '⌖';

    const textWrap =
      document.createElement('span');

    const main =
      document.createElement('span');

    main.className =
      'suggestion-main';

    main.textContent =
      prediction.mainText?.text ||
      prediction.text?.text ||
      'Business';

    const secondary =
      document.createElement('span');

    secondary.className =
      'suggestion-secondary';

    secondary.textContent =
      prediction.secondaryText?.text ||
      '';

    textWrap.append(
      main,
      secondary
    );

    const arrow =
      document.createElement('span');

    arrow.className =
      'suggestion-arrow';

    arrow.textContent =
      '›';

    button.append(
      pin,
      textWrap,
      arrow
    );

    button.addEventListener(
      'click',
      () =>
        choosePrediction(
          prediction
        )
    );

    els.suggestions.appendChild(
      button
    );
  }
}

async function searchBusinesses() {
  const query =
    els.businessSearch.value.trim();

  const mySerial =
    ++state.requestSerial;

  if (query.length < 2) {
    els.suggestions.replaceChildren();

    setSearchState(
      query
        ? 'Type at least 2 characters.'
        : ''
    );

    return;
  }

  try {
    await ensureGoogleReady();

    setSearchState(
      'Searching Google…'
    );

    const request = {
      input: query,

      includedRegionCodes: [
        'au',
      ],

      includedPrimaryTypes: [
        'establishment',
      ],

      language: 'en-AU',

      region: 'au',

      pureServiceAreaBusinessesIncluded:
        true,

      sessionToken:
        state.sessionToken,
    };

    if (
      state.locationBias
    ) {
      request.locationBias =
        state.locationBias;

      request.origin =
        state.locationBias.center;
    }

    const {
      suggestions,
    } =
      await state.placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(
        request
      );

    if (
      mySerial !==
      state.requestSerial
    ) {
      return;
    }

    const predictions =
      suggestions
        .map(
          s =>
            s.placePrediction
        )
        .filter(Boolean)
        .slice(0, 8);

    renderSuggestions(
      predictions
    );

    setSearchState(
      predictions.length
        ? ''
        : 'No matching Australian businesses found. Try adding the suburb.'
    );

    setApiStatus('');

    setLastError(null);
  } catch (error) {
    if (
      mySerial !==
      state.requestSerial
    ) {
      return;
    }

    console.error(error);

    els.suggestions.replaceChildren();

    setLastError(error);

    setSearchState('');

    setApiStatus(
      humanError(error),
      'error'
    );
  }
}

function scheduleSearch() {
  clearTimeout(
    state.searchTimer
  );

  state.searchTimer =
    setTimeout(
      searchBusinesses,
      280
    );
}

async function choosePrediction(
  prediction
) {
  try {
    setSearchState(
      'Loading business details…'
    );

    els.suggestions.replaceChildren();

    const place =
      prediction.toPlace();

    await place.fetchFields({
      fields: [
        'displayName',
        'formattedAddress',
        'location',
        'googleMapsLinks',
        'googleMapsURI',
      ],
    });

    const links =
      place.googleMapsLinks;

    const item = {
      name:
        place.displayName ||
        prediction.mainText?.text ||
        'Unnamed business',

      address:
        place.formattedAddress ||
        prediction.secondaryText?.text ||
        '',

      placeId:
        place.id ||
        prediction.placeId,

      reviewLink:
        cleanGoogleReviewLink(
          links?.writeAReviewURI ||
            ''
        ),

      mapsLink:
        links?.placeURI ||
        place.googleMapsURI ||
        '',

      lat:
        typeof place.location?.lat ===
        'function'
          ? place.location.lat()
          : place.location?.lat ??
            null,

      lng:
        typeof place.location?.lng ===
        'function'
          ? place.location.lng()
          : place.location?.lng ??
            null,
    };

    state.selected =
      item;

    renderSelected();

    saveHistoryItem(
      item
    );

    els.businessSearch.value =
      item.name;

    setSearchState('');

    setApiStatus('');

    setLastError(null);

    newAutocompleteSession();

    setTimeout(
      () =>
        els.selectedSection.scrollIntoView(
          {
            behavior:
              'smooth',

            block:
              'start',
          }
        ),
      60
    );
  } catch (error) {
    console.error(error);

    setLastError(error);

    setSearchState('');

    setApiStatus(
      `Google found the listing but could not load its details. ${humanError(error)}`,
      'error'
    );
  }
}

async function useMyLocation() {
  if (
    !navigator.geolocation
  ) {
    showToast(
      'Location is not supported on this device'
    );

    return;
  }

  els.locationButton.disabled =
    true;

  els.locationButtonLabel.textContent =
    'Locating…';

  navigator.geolocation.getCurrentPosition(
    position => {
      const {
        latitude,
        longitude,
      } =
        position.coords;

      state.locationBias = {
        center: {
          lat: latitude,
          lng: longitude,
        },

        radius: 30000,
      };

      els.locationButton.classList.add(
        'active'
      );

      els.locationButtonLabel.textContent =
        'Location on';

      els.locationButton.disabled =
        false;

      showToast(
        'Nearby businesses will be prioritised'
      );

      if (
        els.businessSearch.value.trim()
          .length >= 2
      ) {
        scheduleSearch();
      }
    },

    error => {
      console.warn(error);

      els.locationButtonLabel.textContent =
        'Use my location';

      els.locationButton.disabled =
        false;

      showToast(
        'Location permission was not granted'
      );
    },

    {
      enableHighAccuracy:
        false,

      timeout:
        8000,

      maximumAge:
        300000,
    }
  );
}

function openSettings() {
  els.apiKeyInput.value =
    state.apiKey;

  els.apiKeyInput.type =
    'password';

  els.toggleKeyButton.textContent =
    'Show';

  els.settingsDialog.showModal();
}

function saveApiKey() {
  const value =
    els.apiKeyInput.value.trim();

  if (!value) {
    showToast(
      'Enter an API key first'
    );

    return;
  }

  localStorage.setItem(
    STORAGE.apiKey,
    value
  );

  state.apiKey =
    value;

  els.settingsDialog.close();

  showToast(
    'API key saved — reloading'
  );

  setTimeout(
    () =>
      location.reload(),
    350
  );
}

function deleteApiKey() {
  localStorage.removeItem(
    STORAGE.apiKey
  );

  state.apiKey =
    '';

  state.mapsLoaded =
    false;

  state.placesLoaded =
    false;

  state.placesLib =
    null;

  state.sessionToken =
    null;

  els.apiKeyInput.value =
    '';

  els.settingsDialog.close();

  els.suggestions.replaceChildren();

  setApiStatus(
    'API key deleted. Add a restricted browser key in Settings to use Google search.'
  );

  updateDiagnostics();

  showToast(
    'Saved API key deleted'
  );
}

async function resetAppCache() {
  try {
    if (
      'serviceWorker' in
      navigator
    ) {
      const regs =
        await navigator.serviceWorker.getRegistrations();

      await Promise.all(
        regs.map(r =>
          r.unregister()
        )
      );
    }

    if (
      'caches' in window
    ) {
      const names =
        await caches.keys();

      await Promise.all(
        names.map(name =>
          caches.delete(name)
        )
      );
    }

    showToast(
      'Old app cache cleared'
    );

    setTimeout(
      () =>
        location.reload(),
      500
    );
  } catch (error) {
    console.error(error);

    showToast(
      'Could not clear cache'
    );
  }
}

function clearSearch() {
  els.businessSearch.value =
    '';

  els.suggestions.replaceChildren();

  setSearchState('');

  els.businessSearch.focus();

  newAutocompleteSession();
}

function clearSelection() {
  state.selected =
    null;

  renderSelected();

  clearSearch();
}

function updateConnectionLabel() {
  els.connectionLabel.textContent =
    navigator.onLine
      ? 'Online'
      : 'Offline — recent links still available';
}

els.businessSearch.addEventListener(
  'input',
  scheduleSearch
);

els.businessSearch.addEventListener(
  'focus',
  () => {
    if (
      els.businessSearch.value.trim()
        .length >= 2 &&
      !els.suggestions.children.length
    ) {
      scheduleSearch();
    }
  }
);

els.businessSearch.addEventListener(
  'keydown',
  event => {
    if (
      event.key ===
      'Enter'
    ) {
      event.preventDefault();

      searchBusinesses();
    }
  }
);

els.clearSearchButton.addEventListener(
  'click',
  clearSearch
);

els.settingsButton.addEventListener(
  'click',
  openSettings
);

els.saveKeyButton.addEventListener(
  'click',
  saveApiKey
);

els.deleteKeyButton.addEventListener(
  'click',
  deleteApiKey
);

els.resetCacheButton.addEventListener(
  'click',
  resetAppCache
);

els.toggleKeyButton.addEventListener(
  'click',
  () => {
    const show =
      els.apiKeyInput.type ===
      'password';

    els.apiKeyInput.type =
      show
        ? 'text'
        : 'password';

    els.toggleKeyButton.textContent =
      show
        ? 'Hide'
        : 'Show';
  }
);

els.locationButton.addEventListener(
  'click',
  useMyLocation
);

els.clearSelectionButton.addEventListener(
  'click',
  clearSelection
);

els.clearHistoryButton.addEventListener(
  'click',
  () => {
    if (
      confirm(
        'Clear all recent businesses saved on this device?'
      )
    ) {
      localStorage.removeItem(
        STORAGE.history
      );

      renderHistory();

      showToast(
        'History cleared'
      );
    }
  }
);

els.copyReviewButton.addEventListener(
  'click',
  () =>
    copyText(
      state.selected?.reviewLink,
      'Review link copied'
    )
);

els.copyPlaceIdButton.addEventListener(
  'click',
  () =>
    copyText(
      state.selected?.placeId,
      'Place ID copied'
    )
);

els.openReviewButton.addEventListener(
  'click',
  () => {
    if (
      state.selected?.reviewLink
    ) {
      window.open(
        state.selected.reviewLink,
        '_blank',
        'noopener,noreferrer'
      );
    }
  }
);

els.openMapsButton.addEventListener(
  'click',
  () => {
    if (
      state.selected?.mapsLink
    ) {
      window.open(
        state.selected.mapsLink,
        '_blank',
        'noopener,noreferrer'
      );
    }
  }
);

els.shareButton.addEventListener(
  'click',
  async () => {
    const item =
      state.selected;

    if (!item) {
      return;
    }

    const url =
      item.reviewLink ||
      item.mapsLink;

    const payload = {
      title:
        `${item.name} review link`,

      text:
        `${item.name}\n${item.address}`,

      url,
    };

    if (
      navigator.share
    ) {
      try {
        await navigator.share(
          payload
        );
      } catch {}
    } else {
      await copyText(
        url,
        'Link copied for sharing'
      );
    }
  }
);

window.addEventListener(
  'online',
  updateConnectionLabel
);

window.addEventListener(
  'offline',
  updateConnectionLabel
);

renderHistory();

renderSelected();

updateConnectionLabel();

updateDiagnostics();

initialiseSearch();

if (
  'serviceWorker' in navigator &&
  location.protocol.startsWith('http')
) {
  window.addEventListener(
    'load',
    async () => {
      try {
        const reg =
          await navigator.serviceWorker.register(
            './service-worker.js?v=3.1.0'
          );

        reg
          .update()
          .catch(() => {});
      } catch (error) {
        console.warn(
          'Service worker registration failed',
          error
        );
      }
    }
  );
}

if (!state.apiKey) {
  setTimeout(
    openSettings,
    350
  );
}
